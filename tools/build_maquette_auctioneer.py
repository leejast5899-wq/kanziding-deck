"""Sculpt a cinema-grade 1:35 Architectural Miniature Maquette figurine (Plan A: realistic proportions, faceless sculptural head, wet-market materials) for the veteran Keelung fish auctioneer (老糶手) in Blender 5.3.1."""
import math
import os
from pathlib import Path
import bpy
import bmesh
from mathutils import Vector, Matrix

ROOT = Path(os.path.expanduser("~/.gemini/antigravity/scratch/kanziding-deck"))
OUT_RAW = ROOT / "art-src" / "glb_raw"
OUT_RAW.mkdir(parents=True, exist_ok=True)


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_mat(name, color, roughness=0.78, metallic=0.0, clearcoat=0.0, coat_rough=0.18):
    mat = bpy.data.materials.new(name=name)
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if clearcoat > 0 and "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = clearcoat
        bsdf.inputs["Coat Roughness"].default_value = coat_rough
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


def make_resin_skin_mat():
    """Matte 1:35 miniature resin/plaster skin with subtle tactile micro-grain (zero plastic shine, zero uncanny)."""
    def px(u, v, x, y):
        n = (math.sin(x * 1.3 + y * 0.7) * math.cos(y * 1.9 - x * 0.5)) * 0.015
        # Subtle warm plaster undertone
        return (0.78 + n, 0.65 + n * 0.9, 0.54 + n * 0.8)
    return make_tex_mat("MaquetteResinSkin", 128, 128, px, roughness=0.80, metallic=0.0)


def make_towel_mat():
    """Iconic Taiwanese market red-and-white woven cotton towel."""
    def px(u, v, x, y):
        weave = 0.94 + 0.06 * ((x + y) % 2)
        # Longitudinal red stripes + end border bands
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


def loft_tube(name, stations, mat, n_seg=18, cap_start=True, cap_end=True, subsurf=1, twist_ref=Vector((0, -1, 0))):
    """
    Loft a smooth anatomical tube along 3D centerline stations using Parallel Transport Frames.
    Each station: (Vector(x,y,z), rx, ry) where rx is along frame normal, ry along binormal.
    """
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    pts = [Vector(s[0]) for s in stations]
    rxs = [s[1] for s in stations]
    rys = [s[2] for s in stations]
    n_st = len(pts)

    # Compute smooth tangents
    tangents = []
    for i in range(n_st):
        if i == 0:
            t = (pts[1] - pts[0]).normalized()
        elif i == n_st - 1:
            t = (pts[-1] - pts[-2]).normalized()
        else:
            t = (pts[i + 1] - pts[i - 1]).normalized()
        tangents.append(t)

    # Initial frame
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
        f = bm.faces.new(rings[0][::-1])
        f.smooth = True
    if cap_end:
        f = bm.faces.new(rings[-1])
        f.smooth = True

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()

    obj = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)
    smooth_and_subsurf(obj, subsurf)
    return obj


def build_maquette_head(mat_skin, mat_hair, center_base=Vector((0.0, -0.055, 1.50))):
    """
    Sculpt a museum-grade faceless 1:35 architectural maquette head:
    refined jawline, chin, brow plane, minimalist nose ridge, ears, and swept-back silver hair cap.
    Faces Blender -Y (which exports to Three.js +Z).
    """
    # Lofted head profile from base of neck/jaw up to crown with subtle anatomical shaping
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    # (dz, y_shift, rx_width, ry_front, ry_back, brow_pinch)
    levels = [
        (0.000,  0.015, 0.052, 0.055, 0.055, 0.000),  # neck top
        (0.030,  0.000, 0.060, 0.072, 0.062, 0.000),  # jaw / chin underside
        (0.058, -0.010, 0.072, 0.094, 0.072, 0.000),  # chin & lower jaw
        (0.100, -0.006, 0.080, 0.098, 0.086, 0.006),  # cheekbone / mid-face
        (0.140, -0.002, 0.084, 0.096, 0.094, 0.012),  # brow ridge plane
        (0.185,  0.004, 0.086, 0.092, 0.098, 0.000),  # forehead / cranium
        (0.228,  0.008, 0.072, 0.076, 0.082, 0.000),  # upper skull
        (0.256,  0.010, 0.042, 0.046, 0.048, 0.000),  # crown taper
        (0.268,  0.010, 0.010, 0.012, 0.012, 0.000),  # crown apex
    ]
    n_seg = 24
    rings = []
    for li, (dz, yoff, rx, ryf, ryb, brow) in enumerate(levels):
        ring = []
        for k in range(n_seg):
            # ang=0 is -Y (front face), ang=pi/2 is +X, ang=pi is +Y (back)
            ang = (k / n_seg) * math.tau
            sx = math.sin(ang)
            cf = math.cos(ang)  # +1 at front (-Y), -1 at back (+Y)
            x = sx * rx
            ry = ryf if cf >= 0 else ryb
            y = yoff - cf * ry
            # Subtle sculptural brow overhang & minimalist nose bridge on exact front centerline (NO eyes/mouth!)
            if li == 4 and cf > 0.65:
                y -= brow * ((cf - 0.65) / 0.35) ** 1.3
            if li == 3 and cf > 0.88:
                # Subtle architectural nose ridge
                y -= 0.016 * ((cf - 0.88) / 0.12) ** 1.2
            # Subtle inward jaw taper at lower chin sides
            if li == 2 and cf > 0.3:
                x *= 0.86
            p = center_base + Vector((x, y, dz))
            ring.append(bm.verts.new(p))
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
    smooth_and_subsurf(head, 2)

    # Subtle sculpted ear volumes (clean simplified C-form)
    for side in (-1, 1):
        bpy.ops.mesh.primitive_uv_sphere_add(
            segments=12, ring_count=8, radius=0.022,
            location=center_base + Vector((side * 0.083, 0.008, 0.118)),
        )
        ear = bpy.context.active_object
        ear.scale = (0.45, 0.78, 1.35)
        ear.rotation_euler = (0.1, side * 0.18, 0)
        ear.data.materials.append(mat_skin)
        smooth_and_subsurf(ear, 1)

    # Sculpted swept-back silver-grey hair cap (veteran Taiwanese uncle hairstyle)
    bm_h = bmesh.new()
    hair_levels = [
        (0.105,  0.036, 0.082, 0.015, 0.096),  # nape / sideburns
        (0.155,  0.016, 0.090, 0.068, 0.104),  # temple line
        (0.198,  0.004, 0.092, 0.096, 0.106),  # front hairline sweep
        (0.242,  0.006, 0.080, 0.086, 0.094),  # upper hair volume
        (0.274,  0.010, 0.048, 0.056, 0.060),  # crown volume
        (0.286,  0.012, 0.012, 0.014, 0.014),  # top
    ]
    h_rings = []
    for hi, (dz, yoff, rx, ryf, ryb) in enumerate(hair_levels):
        ring = []
        for k in range(n_seg):
            ang = (k / n_seg) * math.tau
            sx = math.sin(ang)
            cf = math.cos(ang)
            # Carve open face opening on front lower two rings
            if hi <= 1 and cf > 0.15:
                y = yoff - 0.015 * cf
                x = sx * rx * 0.92
            else:
                ry = ryf if cf >= 0 else ryb
                # Slight sculpted hair-wave ridges on top/back
                wave = 1.0 + 0.025 * math.sin(ang * 7.0 + hi * 0.8)
                x = sx * rx * wave
                y = yoff - cf * ry * wave
            ring.append(bm_h.verts.new(center_base + Vector((x, y, dz))))
        h_rings.append(ring)
    for i in range(len(h_rings) - 1):
        r0, r1 = h_rings[i], h_rings[i + 1]
        for k in range(n_seg):
            kn = (k + 1) % n_seg
            f = bm_h.faces.new((r0[k], r0[kn], r1[kn], r1[k]))
            f.smooth = True
    bm_h.faces.new(h_rings[0][::-1]).smooth = True
    bm_h.faces.new(h_rings[-1]).smooth = True
    bmesh.ops.recalc_face_normals(bm_h, faces=bm_h.faces)
    me_h = bpy.data.meshes.new("SilverHair")
    bm_h.to_mesh(me_h)
    bm_h.free()
    hair = bpy.data.objects.new("SilverHair", me_h)
    bpy.context.collection.objects.link(hair)
    hair.data.materials.append(mat_hair)
    smooth_and_subsurf(hair, 1)


def build_rain_boot(name, foot_pos, yaw, mat_boot, mat_sole):
    """Build a realistic Keelung fish-market tall glossy rubber rain boot flat on Z=0."""
    # Shaft + ankle
    fx, fy = foot_pos
    c, s = math.cos(yaw), math.sin(yaw)

    def local_to_world(lx, ly, lz):
        return Vector((fx + lx * c - ly * s, fy + lx * s + ly * c, lz))

    shaft_st = [
        (local_to_world(0.0,  0.00, 0.055), 0.052, 0.058),
        (local_to_world(0.0,  0.005, 0.12), 0.054, 0.060),
        (local_to_world(0.0,  0.005, 0.24), 0.064, 0.070),
        (local_to_world(0.0,  0.005, 0.36), 0.074, 0.078),  # wide boot cuff top
    ]
    loft_tube(f"{name}_Shaft", shaft_st, mat_boot, n_seg=16, subsurf=1)

    # Boot vamp / foot extending toward -Y (front)
    foot_st = [
        (local_to_world(0.0,  0.055, 0.050), 0.048, 0.042),  # heel back
        (local_to_world(0.0, -0.020, 0.052), 0.054, 0.046),  # instep
        (local_to_world(0.0, -0.105, 0.045), 0.052, 0.038),  # forefoot
        (local_to_world(0.0, -0.165, 0.036), 0.038, 0.026),  # rounded toe box
        (local_to_world(0.0, -0.185, 0.030), 0.016, 0.014),  # toe tip
    ]
    loft_tube(f"{name}_Foot", foot_st, mat_boot, n_seg=14, subsurf=1, twist_ref=Vector((1, 0, 0)))

    # Chunky lugged rubber sole sitting flush at Z = 0.000..0.026
    sole_st = [
        (local_to_world(0.0,  0.062, 0.013), 0.052, 0.013),
        (local_to_world(0.0, -0.020, 0.013), 0.055, 0.013),
        (local_to_world(0.0, -0.115, 0.013), 0.057, 0.013),
        (local_to_world(0.0, -0.175, 0.014), 0.042, 0.013),
        (local_to_world(0.0, -0.194, 0.016), 0.018, 0.011),
    ]
    loft_tube(f"{name}_Sole", sole_st, mat_sole, n_seg=14, subsurf=1, twist_ref=Vector((1, 0, 0)))


def build_sculpted_hand(name, wrist_pos, palm_dir, up_dir, mat_skin, pointing=False):
    """Build a refined 1:35 maquette hand (sculpted palm + thumb + grouped fingers silhouette, zero creepy joints)."""
    p_dir = palm_dir.normalized()
    u_dir = (up_dir - p_dir * up_dir.dot(p_dir)).normalized()
    s_dir = p_dir.cross(u_dir).normalized()

    # Palm + fingers sweep
    if pointing:
        # Expressive raised auctioneer calling hand (open cupped palm + upward gesturing fingers)
        hand_st = [
            (wrist_pos, 0.026, 0.020),
            (wrist_pos + p_dir * 0.045, 0.042, 0.018),
            (wrist_pos + p_dir * 0.095, 0.044, 0.016),
            (wrist_pos + p_dir * 0.145 + u_dir * 0.012, 0.034, 0.012),
            (wrist_pos + p_dir * 0.178 + u_dir * 0.022, 0.016, 0.008),
        ]
    else:
        # Relaxed gesturing hand toward fish crate
        hand_st = [
            (wrist_pos, 0.026, 0.020),
            (wrist_pos + p_dir * 0.045, 0.040, 0.018),
            (wrist_pos + p_dir * 0.090 - u_dir * 0.008, 0.038, 0.015),
            (wrist_pos + p_dir * 0.142 - u_dir * 0.025, 0.026, 0.011),
            (wrist_pos + p_dir * 0.165 - u_dir * 0.035, 0.012, 0.007),
        ]
    loft_tube(f"{name}_Palm", hand_st, mat_skin, n_seg=12, subsurf=1, twist_ref=s_dir)

    # Sculpted thumb opposing the palm
    th_base = wrist_pos + p_dir * 0.035 + s_dir * 0.032
    th_st = [
        (th_base, 0.016, 0.014),
        (th_base + p_dir * 0.032 + s_dir * 0.024 + u_dir * 0.008, 0.014, 0.012),
        (th_base + p_dir * 0.064 + s_dir * 0.030 + u_dir * 0.014, 0.010, 0.009),
    ]
    loft_tube(f"{name}_Thumb", th_st, mat_skin, n_seg=10, subsurf=1, twist_ref=u_dir)


def build_waterproof_apron(mat_apron, mat_strap):
    """Build a sculpted curved waterproof rubber market apron wrapping torso & thighs with organic drapery folds."""
    bm = bmesh.new()
    # Grid from top bib (z=1.34) down to mid-shin skirt (z=0.50), wrapping front (-Y) around hips
    rows = 14
    cols = 15
    verts = []
    for r in range(rows):
        v = r / (rows - 1)  # 0=top bib, 1=bottom hem
        z = 1.34 - v * 0.84
        # Bib narrows at chest (v=0..0.38), flares wide around waist/hips (v=0.45..1.0)
        if v < 0.38:
            t = v / 0.38
            half_ang = 0.42 + 0.58 * t  # narrow bib widening toward waist
            rad_x = 0.165 + 0.025 * t
            rad_y = 0.135 + 0.015 * t
            y_off = -0.025 + 0.012 * t
        else:
            t = (v - 0.38) / 0.62
            half_ang = 1.02 + 0.22 * t  # wraps smoothly around sides of hips/thighs
            rad_x = 0.192 + 0.026 * t
            rad_y = 0.148 + 0.038 * t
            y_off = -0.013 - 0.025 * t  # flares slightly forward over contrapposto stance!

        row_v = []
        for c in range(cols):
            u = (c / (cols - 1)) * 2.0 - 1.0  # -1..+1
            ang = u * half_ang
            # Organic cloth drape folds near lower hem
            fold = 0.012 * math.sin(u * 7.5 + 0.5) * max(0.0, v - 0.35)
            x = math.sin(ang) * rad_x
            y = y_off - math.cos(ang) * (rad_y + fold)
            row_v.append(bm.verts.new((x, y, z)))
        verts.append(row_v)

    for r in range(rows - 1):
        for c in range(cols - 1):
            f = bm.faces.new((verts[r][c], verts[r + 1][c], verts[r + 1][c + 1], verts[r][c + 1]))
            f.smooth = True

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new("WaterproofApron")
    bm.to_mesh(me)
    bm.free()

    apron = bpy.data.objects.new("WaterproofApron", me)
    bpy.context.collection.objects.link(apron)
    apron.data.materials.append(mat_apron)
    solid = apron.modifiers.new(name="Solidify", type="SOLIDIFY")
    solid.thickness = 0.010
    smooth_and_subsurf(apron, 1)

    # Apron neck strap looping cleanly behind neck
    neck_strap = [
        (Vector((-0.072, -0.148, 1.33)), 0.012, 0.006),
        (Vector((-0.088, -0.095, 1.44)), 0.012, 0.006),
        (Vector((-0.068,  0.020, 1.49)), 0.012, 0.006),
        (Vector(( 0.000,  0.068, 1.48)), 0.012, 0.006),
        (Vector(( 0.068,  0.020, 1.49)), 0.012, 0.006),
        (Vector(( 0.088, -0.095, 1.44)), 0.012, 0.006),
        (Vector(( 0.072, -0.148, 1.33)), 0.012, 0.006),
    ]
    loft_tube("ApronNeckStrap", neck_strap, mat_strap, n_seg=8, subsurf=1, twist_ref=Vector((0, 0, 1)))

    # Waist tie band wrapping behind back
    waist_st = []
    for k in range(13):
        ang = -1.15 + (k / 12.0) * (math.tau - 2.30)  # wrap around back (+Y)
        # Wait: front is -Y (ang=0), so back is ang=pi; go from -1.05 via -pi to +1.05
        a = 1.05 + (k / 12.0) * (math.tau - 2.10)
        x = math.sin(a) * 0.186
        y = -0.01 - math.cos(a) * 0.132
        waist_st.append((Vector((x, y, 0.96)), 0.014, 0.007))
    loft_tube("ApronWaistStrap", waist_st, mat_strap, n_seg=8, subsurf=1, twist_ref=Vector((0, 0, 1)))


def build_draped_shoulder_towel(mat_towel):
    """Draped red-and-white striped market towel slung naturally over the auctioneer's left shoulder (+X)."""
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    # Centerline path from mid-back over left shoulder down front chest
    path = [
        Vector((0.125,  0.145, 1.12)),
        Vector((0.138,  0.125, 1.28)),
        Vector((0.145,  0.075, 1.42)),
        Vector((0.142,  0.005, 1.475)),  # shoulder crest
        Vector((0.132, -0.085, 1.43)),
        Vector((0.118, -0.155, 1.31)),
        Vector((0.105, -0.178, 1.14)),
        Vector((0.098, -0.185, 0.96)),   # front hanging tail
    ]
    cols = 9
    rows = len(path)
    grid = []
    for r, p in enumerate(path):
        v = r / (rows - 1)
        t = (path[min(rows - 1, r + 1)] - path[max(0, r - 1)]).normalized()
        side = Vector((1, 0, 0))
        # Orthogonalize width vector
        w_vec = (side - t * side.dot(t)).normalized()
        n_vec = w_vec.cross(t).normalized()
        half_w = 0.068 + 0.012 * math.sin(v * math.pi)
        row_v = []
        for c in range(cols):
            u = c / (cols - 1)
            s_off = (u - 0.5) * 2.0
            # Natural longitudinal towel crease ripple
            ripple = 0.012 * math.cos(s_off * math.pi * 1.5)
            pos = p + w_vec * (s_off * half_w) + n_vec * ripple
            row_v.append(bm.verts.new(pos))
        grid.append(row_v)

    for r in range(rows - 1):
        for c in range(cols - 1):
            f = bm.faces.new((grid[r][c], grid[r][c + 1], grid[r + 1][c + 1], grid[r + 1][c]))
            f.smooth = True
            uvs = [
                (c / (cols - 1), r / (rows - 1)),
                ((c + 1) / (cols - 1), r / (rows - 1)),
                ((c + 1) / (cols - 1), (r + 1) / (rows - 1)),
                (c / (cols - 1), (r + 1) / (rows - 1)),
            ]
            for lp, uv in zip(f.loops, uvs):
                lp[uv_layer].uv = uv

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new("ShoulderTowel")
    bm.to_mesh(me)
    bm.free()

    towel = bpy.data.objects.new("ShoulderTowel", me)
    bpy.context.collection.objects.link(towel)
    towel.data.materials.append(mat_towel)
    solid = towel.modifiers.new(name="Solidify", type="SOLIDIFY")
    solid.thickness = 0.012
    smooth_and_subsurf(towel, 1)


def build_maquette_auctioneer():
    reset_scene()

    # Cohesive 1:35 Architectural Maquette + Wet Market Material Palette
    m_skin = make_resin_skin_mat()
    m_hair = make_mat("SilverHairMat", (0.58, 0.61, 0.65), roughness=0.84)
    m_shirt = make_mat("WorkShirtMat", (0.20, 0.28, 0.37), roughness=0.86)
    m_apron = make_mat("WetApronMat", (0.08, 0.12, 0.17), roughness=0.28, metallic=0.05, clearcoat=0.58, coat_rough=0.16)
    m_strap = make_mat("ApronStrapMat", (0.05, 0.07, 0.10), roughness=0.52)
    m_pants = make_mat("WorkPantsMat", (0.14, 0.17, 0.22), roughness=0.86)
    m_boot = make_mat("RainBootMat", (0.06, 0.11, 0.16), roughness=0.18, metallic=0.04, clearcoat=0.78, coat_rough=0.10)
    m_sole = make_mat("BootSoleMat", (0.36, 0.26, 0.14), roughness=0.72)
    m_towel = make_towel_mat()

    # 1. Grounded Contrapposto Rain Boots (left foot +X slightly forward, right foot -X planted back)
    build_rain_boot("Boot_Right", (-0.115,  0.035),  0.14, m_boot, m_sole)
    build_rain_boot("Boot_Left",  ( 0.118, -0.055), -0.18, m_boot, m_sole)

    # 2. Relaxed Work Trousers from boot cuffs up into pelvis (slight knee bend)
    r_leg = [
        (Vector((-0.115,  0.035, 0.32)), 0.064, 0.066),
        (Vector((-0.112,  0.005, 0.54)), 0.076, 0.080),  # knee
        (Vector((-0.102,  0.012, 0.76)), 0.092, 0.098),  # upper thigh
        (Vector((-0.075,  0.005, 0.90)), 0.100, 0.106),  # hip merge
    ]
    l_leg = [
        (Vector(( 0.118, -0.055, 0.32)), 0.064, 0.066),
        (Vector(( 0.114, -0.075, 0.54)), 0.076, 0.080),  # forward knee
        (Vector(( 0.100, -0.035, 0.76)), 0.092, 0.098),
        (Vector(( 0.075, -0.005, 0.90)), 0.100, 0.106),
    ]
    loft_tube("Leg_Right", r_leg, m_pants, n_seg=16, subsurf=1)
    loft_tube("Leg_Left", l_leg, m_pants, n_seg=16, subsurf=1)

    # Pelvis bridge
    pelvis_st = [
        (Vector((0.0,  0.000, 0.80)), 0.165, 0.108),
        (Vector((0.0, -0.005, 0.90)), 0.175, 0.118),
        (Vector((0.0, -0.008, 0.98)), 0.168, 0.115),
    ]
    loft_tube("Pelvis", pelvis_st, m_pants, n_seg=20, subsurf=1, twist_ref=Vector((1, 0, 0)))

    # 3. Broad Veteran Torso (work shirt, slight forward lean toward fish crate)
    torso_st = [
        (Vector((0.0, -0.008, 0.94)), 0.162, 0.114),  # waist
        (Vector((0.0, -0.018, 1.12)), 0.180, 0.125),  # ribcage
        (Vector((0.0, -0.028, 1.30)), 0.215, 0.132),  # broad chest / shoulders
        (Vector((0.0, -0.034, 1.40)), 0.195, 0.112),  # trapezius slope
        (Vector((0.0, -0.042, 1.46)), 0.095, 0.078),  # shirt collar base
    ]
    loft_tube("Torso_Shirt", torso_st, m_shirt, n_seg=22, subsurf=1, twist_ref=Vector((1, 0, 0)))

    # Neck column rising from open collar into faceless sculpted head
    neck_st = [
        (Vector((0.0, -0.040, 1.42)), 0.058, 0.056),
        (Vector((0.0, -0.048, 1.48)), 0.054, 0.054),
        (Vector((0.0, -0.054, 1.53)), 0.052, 0.054),
    ]
    loft_tube("Neck", neck_st, m_skin, n_seg=16, subsurf=1, twist_ref=Vector((1, 0, 0)))

    # 4. Faceless 1:35 Architectural Maquette Head + Swept Silver Hair
    build_maquette_head(m_skin, m_hair, center_base=Vector((0.0, -0.055, 1.50)))

    # 5. Right Arm (-X): Dynamic Raised Bidding Call Pose! (Rolled-up shirt sleeve + bare matte resin forearm + open calling hand)
    r_sleeve = [
        (Vector((-0.185, -0.025, 1.35)), 0.076, 0.074),  # shoulder deltoid
        (Vector((-0.275, -0.075, 1.29)), 0.064, 0.062),  # mid upper arm
        (Vector((-0.340, -0.145, 1.24)), 0.060, 0.058),  # rolled cuff above elbow
    ]
    loft_tube("Arm_Right_Sleeve", r_sleeve, m_shirt, n_seg=16, subsurf=1, twist_ref=Vector((0, 0, 1)))

    r_forearm = [
        (Vector((-0.335, -0.142, 1.24)), 0.048, 0.046),
        (Vector((-0.365, -0.185, 1.23)), 0.047, 0.045),  # bent elbow
        (Vector((-0.355, -0.255, 1.35)), 0.044, 0.042),  # rising forearm
        (Vector((-0.325, -0.305, 1.49)), 0.032, 0.028),  # wrist
    ]
    loft_tube("Arm_Right_Forearm", r_forearm, m_skin, n_seg=16, subsurf=1, twist_ref=Vector((1, 0, 0)))
    build_sculpted_hand(
        "Hand_Right",
        wrist_pos=Vector((-0.325, -0.305, 1.49)),
        palm_dir=Vector((0.18, -0.32, 0.92)),
        up_dir=Vector((0.2, 0.9, 0.2)),
        mat_skin=m_skin,
        pointing=True,
    )

    # 6. Left Arm (+X): Expressive Forward Gesture toward Fish Crate
    l_sleeve = [
        (Vector((0.185, -0.025, 1.35)), 0.076, 0.074),
        (Vector((0.255, -0.055, 1.22)), 0.062, 0.060),
        (Vector((0.285, -0.095, 1.11)), 0.058, 0.056),  # rolled sleeve cuff
    ]
    loft_tube("Arm_Left_Sleeve", l_sleeve, m_shirt, n_seg=16, subsurf=1, twist_ref=Vector((0, 0, 1)))

    l_forearm = [
        (Vector((0.282, -0.092, 1.11)), 0.046, 0.044),
        (Vector((0.292, -0.115, 1.05)), 0.045, 0.043),  # elbow
        (Vector((0.248, -0.215, 0.99)), 0.040, 0.038),  # forearm forward
        (Vector((0.198, -0.305, 0.95)), 0.030, 0.026),  # wrist
    ]
    loft_tube("Arm_Left_Forearm", l_forearm, m_skin, n_seg=16, subsurf=1, twist_ref=Vector((0, 0, 1)))
    build_sculpted_hand(
        "Hand_Left",
        wrist_pos=Vector((0.198, -0.305, 0.95)),
        palm_dir=Vector((-0.30, -0.88, -0.22)),
        up_dir=Vector((0, 0, 1)),
        mat_skin=m_skin,
        pointing=False,
    )

    # 7. Sculpted Waterproof Rubber Market Apron + Straps
    build_waterproof_apron(m_apron, m_strap)

    # 8. Draped Red-and-White Striped Market Towel over Left Shoulder
    build_draped_shoulder_towel(m_towel)

    # Export clean GLB
    out_path = OUT_RAW / "maquette_auctioneer.glb"
    bpy.ops.export_scene.gltf(
        filepath=str(out_path),
        export_format="GLB",
        export_apply=True,
        export_yup=True,
        export_materials="EXPORT",
    )
    print(f"EXPORTED: {out_path} ({out_path.stat().st_size / 1024:.1f} KB)")

    # Print exact bounding box & poly stats
    bpy.context.view_layer.update()
    deps = bpy.context.evaluated_depsgraph_get()
    total_v = total_f = 0
    min_z = 999.0
    max_z = -999.0
    for o in bpy.context.scene.objects:
        if o.type == "MESH":
            eo = o.evaluated_get(deps)
            me = eo.to_mesh()
            total_v += len(me.vertices)
            total_f += len(me.polygons)
            for v in me.vertices:
                wz = (eo.matrix_world @ v.co).z
                min_z = min(min_z, wz)
                max_z = max(max_z, wz)
            eo.to_mesh_clear()
    print(f"STATS: verts={total_v} faces={total_f} z=[{min_z:.3f}, {max_z:.3f}] height={max_z - min_z:.3f}m")


if __name__ == "__main__":
    build_maquette_auctioneer()
