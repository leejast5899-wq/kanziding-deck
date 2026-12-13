"""Polish hero_auction_crate.glb (physically draped towel resting on crate rim — zero levitation!)
and hero_arcade_bay.glb (dark weathered granite plinth + crisp unstretched brick UVs) for isolated kanziding-deck-tripo-v2."""
import math
import os
from pathlib import Path
import bpy
import bmesh
from mathutils import Vector, Matrix

OUT_DIR = Path(os.path.expanduser("~/.gemini/antigravity/scratch/kanziding-deck-tripo-v2/art-src/props_polished"))
OUT_DIR.mkdir(parents=True, exist_ok=True)


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_mat(name, color, roughness=0.55, metallic=0.0, emission=None, emission_strength=0.0, clearcoat=0.0):
    mat = bpy.data.materials.new(name=name)
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if clearcoat > 0 and "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = clearcoat
    if emission is not None and emission_strength > 0:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def make_tex_mat(name, w, h, px_fn, roughness=0.65, metallic=0.0, clearcoat=0.0):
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


def add_bevel(obj, width=0.014, segments=2):
    mod = obj.modifiers.new(name="Bevel", type="BEVEL")
    mod.width = width
    mod.segments = segments
    mod.limit_method = "ANGLE"


def smooth_shade(obj):
    if obj.type == "MESH":
        for p in obj.data.polygons:
            p.use_smooth = True


def box_project_world_uv(obj, scale=0.6):
    """Apply scale-aware box projection using object world dimensions so bricks never stretch!"""
    bpy.context.view_layer.update()
    me = obj.data
    if not me.uv_layers:
        me.uv_layers.new(name="UVMap")
    uv_layer = me.uv_layers.active.data
    verts = me.vertices
    sx, sy, sz = obj.scale
    for poly in me.polygons:
        n = poly.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for li in poly.loop_indices:
            co = verts[me.loops[li].vertex_index].co
            wx, wy, wz = co.x * sx, co.y * sy, co.z * sz
            if az >= ax and az >= ay:
                u, v = wx * scale, wy * scale
            elif ax >= ay:
                u, v = wy * scale, wz * scale
            else:
                u, v = wx * scale, wz * scale
            uv_layer[li].uv = (u, v)


def mat_red_brick():
    def px(u, v, x, y):
        row = int(v * 12)
        off = 0.5 if (row % 2 == 1) else 0.0
        col = int(u * 6 + off)
        fx = (u * 6 + off) % 1.0
        fy = (v * 12) % 1.0
        if fx < 0.065 or fy < 0.12:
            return (0.11, 0.09, 0.08)
        h = math.sin(row * 19.3 + col * 47.7) * 0.5 + 0.5
        grain = (math.sin(x * 0.65) * math.cos(y * 0.85)) * 0.022
        r = 0.36 + h * 0.14 + grain
        g = 0.14 + h * 0.06 + grain * 0.5
        b = 0.11 + h * 0.04
        ao = 0.84 + 0.16 * min(1.0, fy * 2.5)
        return (min(1.0, r * ao), min(1.0, g * ao), min(1.0, b * ao))
    return make_tex_mat("TaiwanBrick", 256, 256, px, roughness=0.84, metallic=0.0)


def mat_wood(name, base=(0.24, 0.14, 0.08)):
    def px(u, v, x, y):
        ring = math.sin(v * 34.0 + math.sin(u * 10.0) * 1.3) * 0.5 + 0.5
        plank = 0.84 if (int(v * 6) % 2 == 0) else 1.0
        k = (0.76 + 0.28 * ring) * plank
        return (min(1.0, base[0] * k), min(1.0, base[1] * k), min(1.0, base[2] * k))
    return make_tex_mat(name, 256, 256, px, roughness=0.78, metallic=0.02)


def mat_mackerel():
    def px(u, v, x, y):
        stripe = math.sin(u * 40.0 + math.sin(v * 14.0) * 1.6) * 0.5 + 0.5
        if v > 0.50:
            t = min(1.0, (v - 0.50) / 0.50)
            bar = 0.55 + 0.45 * stripe
            return ((0.65 * (1 - t) + 0.10 * t) * bar, (0.76 * (1 - t) + 0.24 * t) * bar, (0.86 * (1 - t) + 0.46 * t) * bar)
        sh = 0.92 + 0.08 * math.sin(u * 55.0) * math.cos(v * 55.0)
        return (0.78 * sh, 0.84 * sh, 0.90 * sh)
    return make_tex_mat("MackerelSkin", 256, 128, px, roughness=0.14, metallic=0.78, clearcoat=0.85)


def mat_towel():
    def px(u, v, x, y):
        weave = 0.93 + 0.07 * ((x + y) % 2)
        is_red = ((x % 32) < 10) or (16 <= y <= 25) or (31 <= y <= 36) or (220 <= y <= 225) or (230 <= y <= 240)
        if is_red:
            return (0.72 * weave, 0.14 * weave, 0.12 * weave)
        return (0.92 * weave, 0.89 * weave, 0.82 * weave)
    return make_tex_mat("TowelStriped", 256, 256, px, roughness=0.88, metallic=0.0)


def create_fish(name, loc, rot_z, scale_f, mat_body, mat_fin, mat_eye):
    bm = bmesh.new()
    stations = [
        (0.34, 0.008, 0.014, 0.00),
        (0.28, 0.036, 0.056, 0.004),
        (0.18, 0.060, 0.095, 0.008),
        (0.05, 0.068, 0.108, 0.008),
        (-0.08, 0.055, 0.088, 0.005),
        (-0.20, 0.032, 0.052, 0.002),
        (-0.30, 0.016, 0.026, 0.00),
        (-0.38, 0.008, 0.062, 0.00),
        (-0.44, 0.004, 0.095, 0.00),
    ]
    n_seg = 16
    rings = []
    for si, (x, ry, rz, zoff) in enumerate(stations):
        bend_y = math.sin((x + 0.2) * 3.8) * 0.024
        ring = []
        for k in range(n_seg):
            ang = (k / n_seg) * math.tau
            py = bend_y + math.cos(ang) * ry
            pz = zoff + math.sin(ang) * rz
            px_c = x + 0.055 if (si == len(stations) - 1 and abs(math.sin(ang)) < 0.35) else x
            ring.append(bm.verts.new((px_c, py, pz)))
        rings.append(ring)
    for i in range(len(rings) - 1):
        r0, r1 = rings[i], rings[i + 1]
        for k in range(n_seg):
            kn = (k + 1) % n_seg
            bm.faces.new((r0[k], r0[kn], r1[kn], r1[k]))
    bm.faces.new(rings[0][::-1])
    bm.faces.new(rings[-1])

    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    me.uv_layers.new(name="UVMap")
    uv_l = me.uv_layers.active.data
    for poly in me.polygons:
        poly.use_smooth = True
        for li in poly.loop_indices:
            co = me.vertices[me.loops[li].vertex_index].co
            uv_l[li].uv = (max(0.0, min(1.0, (co.x + 0.45) / 0.80)), max(0.0, min(1.0, (co.z + 0.11) / 0.22)))
    obj = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat_body)
    obj.location = loc
    obj.rotation_euler = (1.18, -0.06, rot_z)
    obj.scale = (scale_f, scale_f, scale_f)

    world_m = Matrix.Translation(loc) @ Matrix.Rotation(rot_z, 4, 'Z') @ Matrix.Rotation(1.18, 4, 'X') @ Matrix.Scale(scale_f, 4)
    for side in (-1, 1):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=8, radius=0.017 * scale_f, location=world_m @ Vector((0.23, 0.044 * side, 0.025)))
        eye = bpy.context.active_object
        smooth_shade(eye)
        eye.data.materials.append(mat_eye)


def export_glb(filename):
    path = OUT_DIR / filename
    bpy.ops.export_scene.gltf(filepath=str(path), export_format="GLB", export_apply=True, export_yup=True, export_materials="EXPORT")
    print(f"POLISHED: {path.name} ({path.stat().st_size / 1024:.1f} KB)")


def build_polished_crate():
    reset_scene()
    m_wood = mat_wood("PalletWood", (0.24, 0.14, 0.08))
    # Slightly weathered cool-cream styrofoam with dark interior shadow lip (never flat blown-out white)
    m_foam = make_mat("Styrofoam", (0.82, 0.85, 0.88), roughness=0.76, metallic=0.0)
    m_foam_rib = make_mat("StyrofoamRib", (0.72, 0.76, 0.80), roughness=0.80, metallic=0.0)
    m_ice = make_mat("CrushedIce", (0.64, 0.88, 0.98), roughness=0.10, metallic=0.10, emission=(0.10, 0.36, 0.56), emission_strength=0.18, clearcoat=1.0)
    m_mackerel = mat_mackerel()
    m_bream = make_mat("SeaBreamSilver", (0.80, 0.84, 0.90), roughness=0.14, metallic=0.82, clearcoat=0.9)
    m_fin = make_mat("FishFin", (0.20, 0.32, 0.46), roughness=0.28, metallic=0.5)
    m_eye = make_mat("FishEye", (0.02, 0.02, 0.03), roughness=0.02, clearcoat=1.0)
    m_brass = make_mat("BrassClip", (0.86, 0.66, 0.32), roughness=0.24, metallic=0.9)
    m_towel = mat_towel()

    # Damp cedar pallet
    for i in range(-2, 3):
        bpy.ops.mesh.primitive_cube_add(size=1, location=(0, i * 0.24, 0.09))
        s = bpy.context.active_object
        s.scale = (1.66, 0.18, 0.045)
        add_bevel(s, 0.008, 2)
        box_project_world_uv(s, 1.0)
        s.data.materials.append(m_wood)
    for x in (-0.68, 0.0, 0.68):
        bpy.ops.mesh.primitive_cube_add(size=1, location=(x, 0, 0.035))
        r = bpy.context.active_object
        r.scale = (0.12, 1.16, 0.07)
        box_project_world_uv(r, 1.0)
        r.data.materials.append(m_wood)

    # Molded styrofoam crate with structural ribs & subtle dark blue market stripe
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 0.15))
    bot = bpy.context.active_object
    bot.scale = (1.42, 0.96, 0.08)
    add_bevel(bot, 0.014, 2)
    bot.data.materials.append(m_foam)

    for loc, sc, mt in [
        ((0, -0.44, 0.39), (1.42, 0.085, 0.44), m_foam),
        ((0, 0.44, 0.39), (1.42, 0.085, 0.44), m_foam),
        ((-0.67, 0, 0.39), (0.085, 0.96, 0.44), m_foam),
        ((0.67, 0, 0.39), (0.085, 0.96, 0.44), m_foam),
        ((0, -0.458, 0.595), (1.47, 0.052, 0.058), m_foam_rib),
        ((0, 0.458, 0.595), (1.47, 0.052, 0.058), m_foam_rib),
        ((-0.69, 0, 0.595), (0.052, 0.99, 0.058), m_foam_rib),
        ((0.69, 0, 0.595), (0.052, 0.99, 0.058), m_foam_rib),
        # Lower reinforcement molding band
        ((0, -0.46, 0.22), (1.45, 0.03, 0.06), m_foam_rib),
        ((0, 0.46, 0.22), (1.45, 0.03, 0.06), m_foam_rib),
    ]:
        bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
        w = bpy.context.active_object
        w.scale = sc
        add_bevel(w, 0.012, 2)
        w.data.materials.append(mt)

    # Shimmering ice bed + faceted ice crystals
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 0.48))
    ib = bpy.context.active_object
    ib.scale = (1.26, 0.80, 0.14)
    ib.data.materials.append(m_ice)

    for i in range(36):
        ang = i * 2.39996
        r = 0.06 + (i / 36.0) * 0.55
        bpy.ops.mesh.primitive_ico_sphere_add(
            subdivisions=1, radius=0.048 + (i % 4) * 0.012,
            location=(math.cos(ang) * r * 1.15, math.sin(ang) * r * 0.70, 0.56 + (i % 4) * 0.022),
        )
        cr = bpy.context.active_object
        cr.scale = (1.15, 0.82, 0.62)
        cr.rotation_euler = (i * 0.7, i * 0.4, i * 1.1)
        cr.data.materials.append(m_ice)

    # 3 Organic Fish resting on crushed ice
    create_fish("Fish_Mackerel_A", (-0.22, 0.12, 0.64), 0.22, 1.06, m_mackerel, m_fin, m_eye)
    create_fish("Fish_Bream_B", (0.10, -0.14, 0.63), -0.30, 0.96, m_bream, m_fin, m_eye)
    create_fish("Fish_Mackerel_C", (-0.10, -0.22, 0.61), 0.10, 0.88, m_mackerel, m_fin, m_eye)

    # PHYSICALLY GROUNDED draped red-and-white auction towel resting across the RIGHT-FRONT rim of the crate!
    # Zero levitation: rests directly on ice/fish at x=0.25..0.68, bends smoothly over rim at x=0.71, hangs down outer wall to z=0.24!
    bm_t = bmesh.new()
    uv_l = bm_t.loops.layers.uv.new("UVMap")
    # Cross-section path along towel length (from inside crate over right rim and hanging down outside)
    t_path = [
        Vector((0.24, -0.05, 0.625)),  # resting on ice/fish inside crate
        Vector((0.38, -0.04, 0.635)),  # gentle cloth ripple over ice
        Vector((0.54, -0.03, 0.638)),  # approaching inner rim
        Vector((0.68, -0.02, 0.642)),  # resting squarely on top of styrofoam rim!
        Vector((0.735, -0.02, 0.612)), # curving smoothly over outer lip
        Vector((0.745, -0.02, 0.480)), # hanging down outer crate side
        Vector((0.752, -0.02, 0.340)),
        Vector((0.760, -0.02, 0.225)), # hanging tail
    ]
    rows, cols = len(t_path), 11
    grid = []
    for r, p in enumerate(t_path):
        v = r / (rows - 1)
        row = []
        for c in range(cols):
            u = c / (cols - 1)
            y_off = (u - 0.5) * 0.54
            # Soft natural cloth folds
            fold = 0.014 * math.sin(u * math.pi * 4.0 + v * 1.4)
            if r <= 3:
                pt = Vector((p.x, p.y + y_off, p.z + abs(fold)))
            else:
                pt = Vector((p.x + abs(fold), p.y + y_off, p.z))
            row.append(bm_t.verts.new(pt))
        grid.append(row)
    for r in range(rows - 1):
        for c in range(cols - 1):
            f = bm_t.faces.new((grid[r][c], grid[r][c + 1], grid[r + 1][c + 1], grid[r + 1][c]))
            f.smooth = True
            for lp, uv in zip(f.loops, [
                (c / (cols - 1), r / (rows - 1)),
                ((c + 1) / (cols - 1), r / (rows - 1)),
                ((c + 1) / (cols - 1), (r + 1) / (rows - 1)),
                (c / (cols - 1), (r + 1) / (rows - 1)),
            ]):
                lp[uv_l].uv = uv
    bmesh.ops.recalc_face_normals(bm_t, faces=bm_t.faces)
    me_t = bpy.data.meshes.new("GroundedTowel")
    bm_t.to_mesh(me_t)
    bm_t.free()
    towel = bpy.data.objects.new("GroundedTowel", me_t)
    bpy.context.collection.objects.link(towel)
    towel.data.materials.append(m_towel)
    sol = towel.modifiers.new(name="Solidify", type="SOLIDIFY")
    sol.thickness = 0.012
    sub = towel.modifiers.new(name="Subsurf", type="SUBSURF")
    sub.levels = 1
    sub.render_levels = 1

    # Brass lot clip on front rim
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0.24, -0.475, 0.625))
    clip = bpy.context.active_object
    clip.scale = (0.20, 0.035, 0.11)
    add_bevel(clip, 0.006, 2)
    clip.data.materials.append(m_brass)

    export_glb("hero_auction_crate.glb")


def build_polished_arcade():
    reset_scene()
    m_brick = mat_red_brick()
    # Grounded dark weathered Keelung granite plinth (no bright untextured cyan/white box!)
    m_stone = make_mat("DarkGranite", (0.13, 0.16, 0.21), roughness=0.88, metallic=0.02)
    m_timber = mat_wood("ArcadeTimber", (0.16, 0.10, 0.07))
    m_wall = make_mat("ShopInterior", (0.05, 0.08, 0.13), roughness=0.86)
    m_metal = make_mat("LampMetal", (0.12, 0.15, 0.16), roughness=0.38, metallic=0.76)
    m_brass = make_mat("BrassSocket", (0.84, 0.64, 0.32), roughness=0.26, metallic=0.90)
    m_bulb = make_mat("HalogenBulb", (1.0, 0.90, 0.68), roughness=0.08, emission=(1.0, 0.72, 0.30), emission_strength=3.8)
    m_lantern = make_mat("PaperLantern", (1.0, 0.56, 0.20), roughness=0.58, emission=(1.0, 0.52, 0.16), emission_strength=1.9)

    # Stepped dark granite column plinth (grounded & detailed)
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, -1.8, 0.14))
    p_bot = bpy.context.active_object
    p_bot.scale = (0.64, 0.64, 0.28)
    add_bevel(p_bot, 0.022, 2)
    p_bot.data.materials.append(m_stone)

    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, -1.8, 0.44))
    plinth = bpy.context.active_object
    plinth.scale = (0.56, 0.56, 0.34)
    add_bevel(plinth, 0.020, 2)
    plinth.data.materials.append(m_stone)

    # Brick pier with true world-scale UVs (zero stretching!)
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, -1.8, 2.00))
    pillar = bpy.context.active_object
    pillar.scale = (0.48, 0.48, 2.82)
    add_bevel(pillar, 0.015, 2)
    box_project_world_uv(pillar, 0.65)
    pillar.data.materials.append(m_brick)

    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, -1.8, 3.45))
    cap = bpy.context.active_object
    cap.scale = (0.60, 0.60, 0.14)
    add_bevel(cap, 0.018, 2)
    cap.data.materials.append(m_stone)

    # Brick arch voussoirs
    arch_segs = 13
    arch_r = 1.56
    for i in range(arch_segs):
        ang = math.pi - (i + 0.5) * (math.pi / arch_segs)
        vy = math.cos(ang) * arch_r
        vz = 2.68 + math.sin(ang) * 1.18
        bpy.ops.mesh.primitive_cube_add(size=1, location=(0, vy, vz))
        v_obj = bpy.context.active_object
        is_key = (i == arch_segs // 2)
        v_obj.scale = (0.50 if is_key else 0.46, 0.34, 0.44 if is_key else 0.36)
        v_obj.rotation_euler = (-(ang - math.pi / 2), 0, 0)
        add_bevel(v_obj, 0.012, 2)
        box_project_world_uv(v_obj, 0.65)
        v_obj.data.materials.append(m_stone if is_key else m_brick)

    # Upper brick frieze with true world-scale UVs
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 4.10))
    frieze = bpy.context.active_object
    frieze.scale = (0.48, 3.60, 0.52)
    add_bevel(frieze, 0.012, 2)
    box_project_world_uv(frieze, 0.65)
    frieze.data.materials.append(m_brick)

    # Timber ceiling rafters + dark shop wall
    bpy.ops.mesh.primitive_cube_add(size=1, location=(1.28, 0, 4.28))
    deck = bpy.context.active_object
    deck.scale = (2.85, 3.60, 0.12)
    box_project_world_uv(deck, 0.7)
    deck.data.materials.append(m_timber)
    for ry in (-1.35, -0.45, 0.45, 1.35):
        bpy.ops.mesh.primitive_cube_add(size=1, location=(1.28, ry, 4.12))
        rf = bpy.context.active_object
        rf.scale = (2.70, 0.14, 0.20)
        add_bevel(rf, 0.01, 2)
        box_project_world_uv(rf, 0.8)
        rf.data.materials.append(m_timber)

    bpy.ops.mesh.primitive_cube_add(size=1, location=(2.62, 0, 2.15))
    bw = bpy.context.active_object
    bw.scale = (0.16, 3.60, 4.30)
    bw.data.materials.append(m_wall)

    bpy.ops.mesh.primitive_cube_add(size=1, location=(2.18, 0, 0.65))
    cnt = bpy.context.active_object
    cnt.scale = (0.72, 3.20, 0.08)
    add_bevel(cnt, 0.01, 2)
    box_project_world_uv(cnt, 0.8)
    cnt.data.materials.append(m_timber)

    # Vintage enameled halogen lamp + paper lantern
    bpy.ops.mesh.primitive_cylinder_add(vertices=10, radius=0.014, depth=1.08, location=(1.25, 0, 3.62))
    bpy.context.active_object.data.materials.append(m_metal)
    bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.065, depth=0.14, location=(1.25, 0, 3.10))
    smooth_shade(bpy.context.active_object)
    bpy.context.active_object.data.materials.append(m_brass)
    bpy.ops.mesh.primitive_cone_add(vertices=28, radius1=0.34, radius2=0.08, depth=0.22, location=(1.25, 0, 2.98))
    sh = bpy.context.active_object
    sh.modifiers.new(name="Solidify", type="SOLIDIFY").thickness = 0.014
    smooth_shade(sh)
    sh.data.materials.append(m_metal)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=12, radius=0.095, location=(1.25, 0, 2.88))
    smooth_shade(bpy.context.active_object)
    bpy.context.active_object.data.materials.append(m_bulb)

    bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=12, radius=0.19, location=(0.55, -1.15, 2.86))
    lt = bpy.context.active_object
    lt.scale = (0.88, 0.88, 1.32)
    smooth_shade(lt)
    lt.data.materials.append(m_lantern)

    export_glb("hero_arcade_bay.glb")


if __name__ == "__main__":
    build_polished_crate()
    build_polished_arcade()
    print("POLISHED_PROPS_DONE")
