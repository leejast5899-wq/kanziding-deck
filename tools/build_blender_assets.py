"""Generate 7 high-craft, sculpted, UV-textured PBR hero .glb models for 《凌晨兩點的崁仔頂》 using Blender 5.3.1."""
import math
import os
import bpy
import bmesh
from mathutils import Vector, Matrix

OUT_DIR = os.path.expanduser("~/.gemini/antigravity/scratch/kanziding-deck/art-src/glb_raw")
os.makedirs(OUT_DIR, exist_ok=True)


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_mat(name, color, roughness=0.45, metallic=0.0, emission=None, emission_strength=0.0, clearcoat=0.0):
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


def make_tex_mat(name, width, height, pixel_fn, roughness=0.55, metallic=0.0, emission_strength=0.0, clearcoat=0.0):
    """Create a PBR material with a procedurally painted, packed RGBA image texture."""
    mat = bpy.data.materials.new(name=name)
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if clearcoat > 0 and "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = clearcoat

    img = bpy.data.images.new(name=f"{name}_tex", width=width, height=height)
    px = [0.0] * (width * height * 4)
    for y in range(height):
        v = y / max(1, height - 1)
        for x in range(width):
            u = x / max(1, width - 1)
            r, g, b = pixel_fn(u, v, x, y)
            idx = (y * width + x) * 4
            px[idx] = r
            px[idx + 1] = g
            px[idx + 2] = b
            px[idx + 3] = 1.0
    img.pixels = px
    img.pack()

    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = img
    nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    if emission_strength > 0:
        nt.links.new(tex.outputs["Color"], bsdf.inputs["Emission Color"])
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def add_bevel(obj, width=0.015, segments=2):
    mod = obj.modifiers.new(name="Bevel", type="BEVEL")
    mod.width = width
    mod.segments = segments
    mod.limit_method = "ANGLE"


def smooth_shade(obj):
    if obj.type == "MESH":
        for p in obj.data.polygons:
            p.use_smooth = True


def box_project_uv(obj, scale=1.0):
    """Assign clean planar/box UV coordinates so packed textures map crisply without stretching."""
    me = obj.data
    if not me.uv_layers:
        me.uv_layers.new(name="UVMap")
    uv_layer = me.uv_layers.active.data
    verts = me.vertices
    for poly in me.polygons:
        n = poly.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for loop_idx in poly.loop_indices:
            co = verts[me.loops[loop_idx].vertex_index].co
            if az >= ax and az >= ay:
                u, v = co.x * scale, co.y * scale
            elif ax >= ay:
                u, v = co.y * scale, co.z * scale
            else:
                u, v = co.x * scale, co.z * scale
            uv_layer[loop_idx].uv = (u, v)


def export_glb(filename):
    path = os.path.join(OUT_DIR, filename)
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLB",
        export_apply=True,
        export_yup=True,
        export_materials="EXPORT",
    )
    print(f"EXPORTED: {path} ({os.path.getsize(path)} bytes)")


# ------------------------------------------------------------------
# Shared Procedural Textures
# ------------------------------------------------------------------
def mat_red_brick():
    def px(u, v, x, y):
        row = int(v * 14)
        offset = 0.5 if (row % 2 == 1) else 0.0
        col = int((u * 7 + offset))
        fx = (u * 7 + offset) % 1.0
        fy = (v * 14) % 1.0
        if fx < 0.06 or fy < 0.11:
            # Recessed dark warm mortar groove
            return (0.14, 0.11, 0.10)
        # Per-brick earthy Taiwanese red-brick variation
        h = math.sin(row * 19.3 + col * 47.7) * 0.5 + 0.5
        grain = (math.sin(x * 0.65) * math.cos(y * 0.85)) * 0.025
        r = 0.42 + h * 0.16 + grain
        g = 0.16 + h * 0.07 + grain * 0.5
        b = 0.12 + h * 0.04
        # Slight damp darkening near bottom edge of each brick
        ao = 0.86 + 0.14 * min(1.0, fy * 2.5)
        return (min(1.0, r * ao), min(1.0, g * ao), min(1.0, b * ao))
    return make_tex_mat("TaiwanBrick", 256, 256, px, roughness=0.78, metallic=0.02)


def mat_wood_grain(name="CedarWood", base=(0.30, 0.18, 0.10), rough=0.72):
    def px(u, v, x, y):
        ring = math.sin(v * 38.0 + math.sin(u * 12.0) * 1.4) * 0.5 + 0.5
        plank = 0.82 if (int(v * 6) % 2 == 0) else 1.0
        k = (0.78 + 0.28 * ring) * plank
        return (min(1.0, base[0] * k), min(1.0, base[1] * k), min(1.0, base[2] * k))
    return make_tex_mat(name, 256, 256, px, roughness=rough, metallic=0.04)


def mat_mackerel_scales():
    def px(u, v, x, y):
        # Upper back deep metallic ocean-blue with wavy mackerel tiger bars; lower belly bright silver
        stripe = math.sin(u * 42.0 + math.sin(v * 14.0) * 1.8) * 0.5 + 0.5
        if v > 0.52:
            t = min(1.0, (v - 0.52) / 0.48)
            bar = 0.55 + 0.45 * stripe
            r = (0.68 * (1 - t) + 0.11 * t) * bar
            g = (0.78 * (1 - t) + 0.24 * t) * bar
            b = (0.86 * (1 - t) + 0.44 * t) * bar
            return (r, g, b)
        shimmer = 0.92 + 0.08 * math.sin(u * 60.0) * math.cos(v * 60.0)
        return (0.78 * shimmer, 0.84 * shimmer, 0.90 * shimmer)
    return make_tex_mat("MackerelSkin", 256, 128, px, roughness=0.14, metallic=0.78, clearcoat=0.85)


def mat_striped_towel():
    def px(u, v, x, y):
        weave = 0.94 + 0.06 * ((x + y) % 2)
        is_red = ((x % 34) < 11) or (16 <= y <= 26) or (32 <= y <= 37) or (218 <= y <= 224) or (230 <= y <= 240)
        if is_red:
            return (0.76 * weave, 0.15 * weave, 0.13 * weave)
        return (0.94 * weave, 0.91 * weave, 0.85 * weave)
    return make_tex_mat("TowelStriped", 256, 256, px, roughness=0.86, metallic=0.0)


def create_organic_fish(name, loc, rot_z, scale_f, mat_body, mat_fin, mat_eye):
    """Loft a smooth organic curved fish mesh via bmesh elliptical rings along spine."""
    bm = bmesh.new()
    # Profile along X from nose (+0.34) to tail root (-0.32): (x, half_width_y, half_height_z, z_offset)
    stations = [
        (0.34, 0.008, 0.014, 0.00),
        (0.28, 0.036, 0.056, 0.004),
        (0.18, 0.060, 0.095, 0.008),
        (0.05, 0.068, 0.108, 0.008),
        (-0.08, 0.055, 0.088, 0.005),
        (-0.20, 0.032, 0.052, 0.002),
        (-0.30, 0.016, 0.026, 0.00),
        (-0.38, 0.008, 0.062, 0.00),  # Tail flare
        (-0.44, 0.004, 0.095, 0.00),  # Forked caudal fin outer
    ]
    n_seg = 16
    rings = []
    for si, (x, ry, rz, zoff) in enumerate(stations):
        # Gentle organic S-curve bend in Y so fish looks natural on ice
        bend_y = math.sin((x + 0.2) * 3.8) * 0.025
        ring = []
        for k in range(n_seg):
            ang = (k / n_seg) * math.tau
            py = bend_y + math.cos(ang) * ry
            pz = zoff + math.sin(ang) * rz
            # Slight dorsal pinch at top & notch at tail center
            if si == len(stations) - 1 and abs(math.sin(ang)) < 0.35:
                px_c = x + 0.055
            else:
                px_c = x
            ring.append(bm.verts.new((px_c, py, pz)))
        rings.append(ring)

    # Connect rings
    for i in range(len(rings) - 1):
        r0, r1 = rings[i], rings[i + 1]
        for k in range(n_seg):
            kn = (k + 1) % n_seg
            bm.faces.new((r0[k], r0[kn], r1[kn], r1[k]))
    # Cap nose & tail
    bm.faces.new(rings[0][::-1])
    bm.faces.new(rings[-1])

    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()

    # Assign clean lateral UV (u along length X, v along height Z)
    me.uv_layers.new(name="UVMap")
    uv_layer = me.uv_layers.active.data
    for poly in me.polygons:
        poly.use_smooth = True
        for li in poly.loop_indices:
            co = me.vertices[me.loops[li].vertex_index].co
            u = (co.x + 0.45) / 0.80
            v = (co.z + 0.11) / 0.22
            uv_layer[li].uv = (max(0.0, min(1.0, u)), max(0.0, min(1.0, v)))

    obj = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat_body)
    obj.location = loc
    # Lay fish slightly tilted on its side on the crushed ice
    obj.rotation_euler = (1.18, -0.06, rot_z)
    obj.scale = (scale_f, scale_f, scale_f)

    # Add glossy eye + dorsal fin attached in world coordinates
    world_m = obj.matrix_world if False else Matrix.Translation(loc) @ Matrix.Rotation(rot_z, 4, 'Z') @ Matrix.Rotation(1.18, 4, 'X') @ Matrix.Scale(scale_f, 4)
    for side in (-1, 1):
        epos = world_m @ Vector((0.23, 0.044 * side, 0.025))
        bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=8, radius=0.017 * scale_f, location=epos)
        eye = bpy.context.active_object
        smooth_shade(eye)
        eye.data.materials.append(mat_eye)

    # Dorsal fin ridge
    dpos = world_m @ Vector((0.02, 0.0, 0.115))
    bpy.ops.mesh.primitive_cone_add(vertices=4, radius1=0.08 * scale_f, depth=0.09 * scale_f, location=dpos)
    dfin = bpy.context.active_object
    dfin.rotation_euler = (1.18, -0.15, rot_z)
    dfin.scale = (1.6, 0.14, 0.85)
    dfin.data.materials.append(mat_fin)
    return obj


# ------------------------------------------------------------------
# 1. hero_auction_crate.glb — High-Craft Organic Fish, Crushed Ice, Pallet & Draped Towel
# ------------------------------------------------------------------
def build_auction_crate():
    reset_scene()
    m_wood = mat_wood_grain("PalletWood", (0.28, 0.17, 0.10), rough=0.76)
    m_foam = make_mat("Styrofoam", (0.90, 0.93, 0.96), roughness=0.68, metallic=0.02)
    m_ice = make_mat("CrushedIce", (0.68, 0.91, 1.0), roughness=0.08, metallic=0.12, emission=(0.14, 0.48, 0.72), emission_strength=0.28, clearcoat=1.0)
    m_mackerel = mat_mackerel_scales()
    m_bream = make_mat("SeaBreamSilver", (0.82, 0.85, 0.90), roughness=0.12, metallic=0.84, clearcoat=0.9)
    m_fin = make_mat("FishFin", (0.22, 0.34, 0.48), roughness=0.25, metallic=0.55)
    m_eye = make_mat("FishEye", (0.02, 0.02, 0.03), roughness=0.02, metallic=0.1, clearcoat=1.0)
    m_brass = make_mat("BrassClip", (0.88, 0.68, 0.34), roughness=0.22, metallic=0.92)
    m_towel = mat_striped_towel()

    # Slatted damp cedar pallet
    for i in range(-2, 3):
        bpy.ops.mesh.primitive_cube_add(size=1, location=(0, i * 0.24, 0.09))
        slat = bpy.context.active_object
        slat.scale = (1.66, 0.18, 0.045)
        add_bevel(slat, 0.008, 2)
        box_project_uv(slat, 1.2)
        slat.data.materials.append(m_wood)
    for x in (-0.68, 0.0, 0.68):
        bpy.ops.mesh.primitive_cube_add(size=1, location=(x, 0, 0.035))
        r = bpy.context.active_object
        r.scale = (0.12, 1.16, 0.07)
        box_project_uv(r, 1.2)
        r.data.materials.append(m_wood)

    # Molded styrofoam crate with corner reinforcement ribs & side grip slots
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 0.15))
    bot = bpy.context.active_object
    bot.scale = (1.42, 0.96, 0.08)
    add_bevel(bot, 0.015, 2)
    bot.data.materials.append(m_foam)

    for loc, sc in [
        ((0, -0.44, 0.39), (1.42, 0.085, 0.44)),
        ((0, 0.44, 0.39), (1.42, 0.085, 0.44)),
        ((-0.67, 0, 0.39), (0.085, 0.96, 0.44)),
        ((0.67, 0, 0.39), (0.085, 0.96, 0.44)),
        # Top molded lip & corner ribs
        ((0, -0.455, 0.59), (1.46, 0.045, 0.055)),
        ((0, 0.455, 0.59), (1.46, 0.045, 0.055)),
        ((-0.685, 0, 0.59), (0.045, 0.98, 0.055)),
        ((0.685, 0, 0.59), (0.045, 0.98, 0.055)),
    ]:
        bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
        w = bpy.context.active_object
        w.scale = sc
        add_bevel(w, 0.014, 2)
        w.data.materials.append(m_foam)

    # Shimmering crushed ice bed + 36 faceted ice crystals
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 0.48))
    ice_bed = bpy.context.active_object
    ice_bed.scale = (1.26, 0.80, 0.14)
    ice_bed.data.materials.append(m_ice)

    for i in range(36):
        ang = i * 2.39996
        r = 0.06 + (i / 36.0) * 0.55
        ix = math.cos(ang) * r * 1.16
        iy = math.sin(ang) * r * 0.72
        iz = 0.56 + (i % 4) * 0.022
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.048 + (i % 4) * 0.012, location=(ix, iy, iz))
        cr = bpy.context.active_object
        cr.scale = (1.15, 0.82, 0.62)
        cr.rotation_euler = (i * 0.7, i * 0.4, i * 1.1)
        cr.data.materials.append(m_ice)

    # 3 Organic Lofted Fish (2 striped mackerels + 1 gleaming silver sea bream)
    create_organic_fish("Fish_Mackerel_A", (-0.16, 0.15, 0.64), 0.24, 1.05, m_mackerel, m_fin, m_eye)
    create_organic_fish("Fish_Bream_B", (0.20, -0.13, 0.63), -0.35, 0.96, m_bream, m_fin, m_eye)
    create_organic_fish("Fish_Mackerel_C", (-0.04, -0.22, 0.61), 0.10, 0.88, m_mackerel, m_fin, m_eye)

    # Sculpted draped red-and-white auction towel hovering over the center
    bpy.ops.mesh.primitive_grid_add(x_subdivisions=18, y_subdivisions=12, size=1.0, location=(0, 0, 1.10))
    towel = bpy.context.active_object
    towel.scale = (0.90, 0.62, 1.0)
    for v in towel.data.vertices:
        x, y = v.co.x, v.co.y
        arch = -0.40 * (x * x) - 0.18 * (y * y)
        fold = 0.04 * math.sin(x * 11.0) * math.cos(y * 6.0) + 0.015 * math.cos(x * 18.0)
        v.co.z = arch + fold
    solid = towel.modifiers.new(name="Solidify", type="SOLIDIFY")
    solid.thickness = 0.014
    smooth_shade(towel)
    towel.data.materials.append(m_towel)

    # Brass auction lot tag clipped to front rim
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0.44, -0.47, 0.62))
    clip = bpy.context.active_object
    clip.scale = (0.20, 0.035, 0.11)
    add_bevel(clip, 0.006, 2)
    clip.data.materials.append(m_brass)

    export_glb("hero_auction_crate.glb")


# ------------------------------------------------------------------
# 2. hero_arcade_bay.glb — True 3D Sculpted Xiao 1st Road Brick Archway + Halogen Pendant Lamp
# ------------------------------------------------------------------
def build_arcade_bay():
    reset_scene()
    m_brick = mat_red_brick()
    m_stone = make_mat("CutStone", (0.32, 0.36, 0.42), roughness=0.72, metallic=0.05)
    m_timber = mat_wood_grain("ArcadeTimber", (0.18, 0.12, 0.08), rough=0.78)
    m_wall = make_mat("ShopInterior", (0.07, 0.10, 0.15), roughness=0.82)
    m_metal = make_mat("LampMetal", (0.14, 0.18, 0.17), roughness=0.34, metallic=0.78)
    m_brass = make_mat("BrassSocket", (0.84, 0.66, 0.34), roughness=0.25, metallic=0.90)
    m_bulb = make_mat("HalogenBulb", (1.0, 0.92, 0.72), roughness=0.08, emission=(1.0, 0.78, 0.36), emission_strength=4.5)
    m_lantern = make_mat("PaperLantern", (1.0, 0.56, 0.20), roughness=0.55, emission=(1.0, 0.52, 0.16), emission_strength=2.2)

    # Front column pier (x = 0, y = -1.8) + chamfered stone plinth
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, -1.8, 0.30))
    plinth = bpy.context.active_object
    plinth.scale = (0.58, 0.58, 0.60)
    add_bevel(plinth, 0.025, 2)
    plinth.data.materials.append(m_stone)

    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, -1.8, 1.98))
    pillar = bpy.context.active_object
    pillar.scale = (0.48, 0.48, 2.84)
    add_bevel(pillar, 0.015, 2)
    box_project_uv(pillar, 0.85)
    pillar.data.materials.append(m_brick)

    # Molded stone capital cornice above pillar
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, -1.8, 3.44))
    cap = bpy.context.active_object
    cap.scale = (0.60, 0.60, 0.14)
    add_bevel(cap, 0.018, 2)
    cap.data.materials.append(m_stone)

    # Sculpted semicircular brick arch voussoirs spanning y = -1.8 to y = +1.8 (radius = 1.56)
    arch_segs = 13
    arch_r = 1.56
    for i in range(arch_segs):
        ang = math.pi - (i + 0.5) * (math.pi / arch_segs)
        vy = math.cos(ang) * arch_r
        vz = 2.68 + math.sin(ang) * 1.18
        bpy.ops.mesh.primitive_cube_add(size=1, location=(0, vy, vz))
        voussoir = bpy.context.active_object
        is_key = (i == arch_segs // 2)
        voussoir.scale = (0.50 if is_key else 0.46, 0.34, 0.44 if is_key else 0.36)
        voussoir.rotation_euler = (-(ang - math.pi / 2), 0, 0)
        add_bevel(voussoir, 0.012, 2)
        box_project_uv(voussoir, 0.9)
        voussoir.data.materials.append(m_stone if is_key else m_brick)

    # Upper brick spandrel frieze beam across the top of the bay
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 4.10))
    frieze = bpy.context.active_object
    frieze.scale = (0.48, 3.60, 0.52)
    add_bevel(frieze, 0.012, 2)
    box_project_uv(frieze, 0.85)
    frieze.data.materials.append(m_brick)

    # Exposed timber ceiling rafters spanning x = 0 to x = +2.55 (arcade depth = 2.55m!)
    bpy.ops.mesh.primitive_cube_add(size=1, location=(1.28, 0, 4.28))
    deck = bpy.context.active_object
    deck.scale = (2.85, 3.60, 0.12)
    box_project_uv(deck, 0.8)
    deck.data.materials.append(m_timber)
    for ry in (-1.35, -0.45, 0.45, 1.35):
        bpy.ops.mesh.primitive_cube_add(size=1, location=(1.28, ry, 4.12))
        rafter = bpy.context.active_object
        rafter.scale = (2.70, 0.14, 0.20)
        add_bevel(rafter, 0.01, 2)
        box_project_uv(rafter, 1.0)
        rafter.data.materials.append(m_timber)

    # Interior dark shop wall & wooden display counter ledge
    bpy.ops.mesh.primitive_cube_add(size=1, location=(2.62, 0, 2.15))
    bwall = bpy.context.active_object
    bwall.scale = (0.16, 3.60, 4.30)
    bwall.data.materials.append(m_wall)

    bpy.ops.mesh.primitive_cube_add(size=1, location=(2.18, 0, 0.65))
    counter = bpy.context.active_object
    counter.scale = (0.72, 3.20, 0.08)
    add_bevel(counter, 0.01, 2)
    box_project_uv(counter, 1.0)
    counter.data.materials.append(m_timber)

    # Vintage enameled hanging halogen lamp in bay center (x = 1.25, y = 0)
    bpy.ops.mesh.primitive_cylinder_add(vertices=10, radius=0.014, depth=1.08, location=(1.25, 0, 3.62))
    cord = bpy.context.active_object
    cord.data.materials.append(m_metal)

    bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.065, depth=0.14, location=(1.25, 0, 3.10))
    sock = bpy.context.active_object
    smooth_shade(sock)
    sock.data.materials.append(m_brass)

    bpy.ops.mesh.primitive_cone_add(vertices=28, radius1=0.34, radius2=0.08, depth=0.22, location=(1.25, 0, 2.98))
    shade = bpy.context.active_object
    solid = shade.modifiers.new(name="Solidify", type="SOLIDIFY")
    solid.thickness = 0.014
    smooth_shade(shade)
    shade.data.materials.append(m_metal)

    bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=12, radius=0.095, location=(1.25, 0, 2.88))
    bulb = bpy.context.active_object
    smooth_shade(bulb)
    bulb.data.materials.append(m_bulb)

    # Traditional glowing ribbed paper lantern tucked under front arch
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=12, radius=0.19, location=(0.55, -1.15, 2.86))
    lant = bpy.context.active_object
    lant.scale = (0.88, 0.88, 1.32)
    smooth_shade(lant)
    lant.data.materials.append(m_lantern)

    export_glb("hero_arcade_bay.glb")


# ------------------------------------------------------------------
# 3. hero_fishing_boat.glb — Sculpted Taiwanese Wooden Sampan Fishing Boat for S2 Xu-chuan River
# ------------------------------------------------------------------
def build_fishing_boat():
    reset_scene()
    m_hull = mat_wood_grain("BoatHull", (0.28, 0.17, 0.11), rough=0.68)
    m_trim = make_mat("BoatBlueTrim", (0.14, 0.38, 0.56), roughness=0.45, metallic=0.15)
    m_cabin = make_mat("CabinCream", (0.86, 0.82, 0.74), roughness=0.58)
    m_win = make_mat("WarmWindow", (1.0, 0.78, 0.36), roughness=0.12, emission=(1.0, 0.72, 0.28), emission_strength=2.8)
    m_brass = make_mat("BoatBrass", (0.86, 0.68, 0.34), roughness=0.24, metallic=0.90)
    m_basket = mat_wood_grain("BambooBasket", (0.58, 0.42, 0.22), rough=0.80)

    # Lofted curved sampan wooden hull along X (-1.35 stern to +1.55 bow)
    bm = bmesh.new()
    stations = [
        (-1.35, 0.42, 0.52, 0.08, 0.44),
        (-0.85, 0.54, 0.66, 0.02, 0.42),
        (0.00,  0.58, 0.72, 0.00, 0.40),
        (0.78,  0.44, 0.58, 0.03, 0.48),
        (1.25,  0.18, 0.30, 0.14, 0.62),
        (1.55,  0.02, 0.04, 0.32, 0.78),
    ]
    rings = []
    for x, wb, wt, zb, zt in stations:
        # 6-point cross section: keel -> chine R -> gunwale R -> gunwale L -> chine L
        pts = [
            (x, 0.0, zb),
            (x, wb, zb + 0.06),
            (x, wt, zt),
            (x, -wt, zt),
            (x, -wb, zb + 0.06),
        ]
        rings.append([bm.verts.new(p) for p in pts])
    for i in range(len(rings) - 1):
        r0, r1 = rings[i], rings[i + 1]
        for k in range(len(r0)):
            kn = (k + 1) % len(r0)
            bm.faces.new((r0[k], r0[kn], r1[kn], r1[k]))
    bm.faces.new(rings[0][::-1])
    bm.faces.new(rings[-1])

    me = bpy.data.meshes.new("SampanHull")
    bm.to_mesh(me)
    bm.free()
    hull = bpy.data.objects.new("SampanHull", me)
    bpy.context.collection.objects.link(hull)
    box_project_uv(hull, 0.9)
    smooth_shade(hull)
    hull.data.materials.append(m_hull)

    # Blue painted gunwale stripe along sides
    for sy in (-0.54, 0.54):
        bpy.ops.mesh.primitive_cube_add(size=1, location=(-0.05, sy, 0.44))
        rail = bpy.context.active_object
        rail.scale = (2.15, 0.06, 0.08)
        add_bevel(rail, 0.01, 2)
        rail.data.materials.append(m_trim)

    # Wheelhouse cabin with overhanging roof & warm glowing windows
    bpy.ops.mesh.primitive_cube_add(size=1, location=(-0.18, 0, 0.78))
    cab = bpy.context.active_object
    cab.scale = (0.82, 0.76, 0.68)
    add_bevel(cab, 0.02, 2)
    cab.data.materials.append(m_cabin)

    bpy.ops.mesh.primitive_cube_add(size=1, location=(-0.16, 0, 1.15))
    roof = bpy.context.active_object
    roof.scale = (0.98, 0.88, 0.07)
    add_bevel(roof, 0.015, 2)
    roof.data.materials.append(m_trim)

    # Glowing cabin windows (front + sides)
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0.24, 0, 0.84))
    w_front = bpy.context.active_object
    w_front.scale = (0.03, 0.56, 0.28)
    w_front.data.materials.append(m_win)
    for sy in (-0.39, 0.39):
        bpy.ops.mesh.primitive_cube_add(size=1, location=(-0.18, sy, 0.84))
        ws = bpy.context.active_object
        ws.scale = (0.50, 0.03, 0.26)
        ws.data.materials.append(m_win)

    # Timber mast + brass harbor lantern at peak
    bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.032, depth=1.35, location=(0.45, 0, 1.05))
    mast = bpy.context.active_object
    smooth_shade(mast)
    mast.data.materials.append(m_hull)

    bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=10, radius=0.085, location=(0.45, 0, 1.72))
    lamp = bpy.context.active_object
    smooth_shade(lamp)
    lamp.data.materials.append(m_win)

    # Two woven bamboo fish baskets on stern deck
    for bx, by in [(-0.88, -0.22), (-0.82, 0.22)]:
        bpy.ops.mesh.primitive_cylinder_add(vertices=18, radius=0.20, depth=0.26, location=(bx, by, 0.56))
        bsk = bpy.context.active_object
        box_project_uv(bsk, 2.0)
        bsk.data.materials.append(m_basket)

    # Brass mooring bollard at bow
    bpy.ops.mesh.primitive_cylinder_add(vertices=14, radius=0.045, depth=0.18, location=(1.05, 0, 0.64))
    bol = bpy.context.active_object
    smooth_shade(bol)
    bol.data.materials.append(m_brass)

    export_glb("hero_fishing_boat.glb")


# ------------------------------------------------------------------
# 4. hero_zv_e1_rig.glb — Detailed Sony ZV-E1 + LCD Viewfinder HUD + 24-70mm + Deadcat + T7 SSD
# ------------------------------------------------------------------
def build_zv_e1_rig():
    reset_scene()
    m_body = make_mat("CamBody", (0.08, 0.09, 0.11), roughness=0.38, metallic=0.42)
    m_grip = make_mat("Grip", (0.04, 0.04, 0.05), roughness=0.86)
    m_metal = make_mat("LensMetal", (0.22, 0.24, 0.28), roughness=0.22, metallic=0.92)
    m_orange = make_mat("SonyOrange", (0.94, 0.42, 0.12), roughness=0.22, metallic=0.82)
    m_glass = make_mat("LensGlass", (0.06, 0.16, 0.36), roughness=0.03, metallic=0.30, emission=(0.12, 0.34, 0.66), emission_strength=0.48, clearcoat=1.0)
    m_rec = make_mat("RecLED", (1.0, 0.10, 0.06), roughness=0.12, emission=(1.0, 0.14, 0.08), emission_strength=4.2)
    m_fur = make_mat("Deadcat", (0.24, 0.26, 0.30), roughness=0.96)
    m_ssd = make_mat("T7Blue", (0.10, 0.30, 0.56), roughness=0.24, metallic=0.82, clearcoat=0.4)

    # Custom glowing camera monitor HUD texture (rule of thirds + REC red dot + audio meters)
    def hud_px(u, v, x, y):
        # Dark blue-amber market preview gradient
        r = 0.06 + 0.22 * (1 - abs(u - 0.55) * 1.4) * max(0.0, 1 - abs(v - 0.55) * 1.6)
        g = 0.09 + 0.16 * (1 - abs(u - 0.55) * 1.4) * max(0.0, 1 - abs(v - 0.55) * 1.6)
        b = 0.14 + 0.10 * (1 - v)
        # Rule of thirds grid lines
        if abs(u - 0.333) < 0.008 or abs(u - 0.666) < 0.008 or abs(v - 0.333) < 0.012 or abs(v - 0.666) < 0.012:
            r, g, b = 0.35, 0.45, 0.55
        # Red REC indicator top-left
        if (u - 0.12) ** 2 + (v - 0.85) ** 2 < 0.0022:
            return (1.0, 0.14, 0.10)
        # Dual-track audio level meters bottom-left (-6dB safe green/amber bars)
        if 0.08 <= u <= 0.42 and (0.10 <= v <= 0.14 or 0.17 <= v <= 0.21):
            return (0.22, 0.88, 0.48) if u < 0.34 else (1.0, 0.72, 0.18)
        return (max(0.0, r), max(0.0, g), max(0.0, b))
    m_lcd = make_tex_mat("CamLCD", 256, 160, hud_px, roughness=0.08, emission_strength=1.5, clearcoat=0.9)

    # Carbon monopod with twist-lock collars & weighted base
    bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=0.028, depth=0.78, location=(0, 0, 0.39))
    pole = bpy.context.active_object
    smooth_shade(pole)
    pole.data.materials.append(m_metal)
    for cz in (0.24, 0.52):
        bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=0.036, depth=0.055, location=(0, 0, cz))
        col = bpy.context.active_object
        smooth_shade(col)
        col.data.materials.append(m_grip)

    bpy.ops.mesh.primitive_cylinder_add(vertices=28, radius=0.17, depth=0.036, location=(0, 0, 0.018))
    foot = bpy.context.active_object
    add_bevel(foot, 0.008, 2)
    foot.data.materials.append(m_grip)

    # Fluid head & pan bar
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 0.82))
    head = bpy.context.active_object
    head.scale = (0.17, 0.15, 0.09)
    add_bevel(head, 0.012, 2)
    head.data.materials.append(m_metal)

    bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.012, depth=0.32, location=(-0.15, -0.10, 0.78))
    pan = bpy.context.active_object
    pan.rotation_euler = (0.45, 0.9, 0.2)
    pan.data.materials.append(m_grip)

    # ZV-E1 Chassis + Grip + Top dials
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 0.99))
    body = bpy.context.active_object
    body.scale = (0.34, 0.16, 0.22)
    add_bevel(body, 0.022, 3)
    body.data.materials.append(m_body)

    bpy.ops.mesh.primitive_cylinder_add(vertices=18, radius=0.056, depth=0.20, location=(-0.15, 0.05, 0.98))
    grip = bpy.context.active_object
    smooth_shade(grip)
    grip.data.materials.append(m_grip)

    bpy.ops.mesh.primitive_cylinder_add(vertices=18, radius=0.032, depth=0.028, location=(-0.12, 0.0, 1.11))
    dial = bpy.context.active_object
    smooth_shade(dial)
    dial.data.materials.append(m_metal)

    # Stepped 24-70mm F2.8 lens + Sony copper-orange ring + tulip lens hood
    bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=0.095, depth=0.28, location=(0.02, 0.20, 0.99))
    lens = bpy.context.active_object
    lens.rotation_euler = (math.pi / 2, 0, 0)
    smooth_shade(lens)
    lens.data.materials.append(m_body)

    bpy.ops.mesh.primitive_torus_add(major_radius=0.098, minor_radius=0.0085, location=(0.02, 0.09, 0.99))
    ring = bpy.context.active_object
    ring.rotation_euler = (math.pi / 2, 0, 0)
    smooth_shade(ring)
    ring.data.materials.append(m_orange)

    for ly in (0.16, 0.25):
        bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=0.103, depth=0.055, location=(0.02, ly, 0.99))
        fr = bpy.context.active_object
        fr.rotation_euler = (math.pi / 2, 0, 0)
        smooth_shade(fr)
        fr.data.materials.append(m_grip)

    bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=14, radius=0.084, location=(0.02, 0.33, 0.99))
    glass = bpy.context.active_object
    glass.scale = (1.0, 0.22, 1.0)
    smooth_shade(glass)
    glass.data.materials.append(m_glass)

    bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=8, radius=0.015, location=(-0.11, 0.085, 1.07))
    rec = bpy.context.active_object
    rec.data.materials.append(m_rec)

    # Top directional shotgun mic with deadcat
    bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.016, depth=0.07, location=(0.02, 0.0, 1.13))
    mount = bpy.context.active_object
    mount.data.materials.append(m_metal)
    bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=0.044, depth=0.29, location=(0.02, 0.09, 1.19))
    mic = bpy.context.active_object
    mic.rotation_euler = (math.pi / 2, 0, 0)
    smooth_shade(mic)
    mic.data.materials.append(m_fur)

    # Articulated LCD monitor with live HUD texture
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0.28, -0.02, 0.99))
    lcd_frame = bpy.context.active_object
    lcd_frame.scale = (0.20, 0.022, 0.13)
    lcd_frame.rotation_euler = (0, 0, -0.22)
    add_bevel(lcd_frame, 0.005, 2)
    lcd_frame.data.materials.append(m_body)

    bpy.ops.mesh.primitive_plane_add(size=1, location=(0.28, -0.006, 0.99))
    lcd_scr = bpy.context.active_object
    lcd_scr.scale = (0.18, 0.11, 1.0)
    lcd_scr.rotation_euler = (math.pi / 2, 0, -0.22)
    lcd_scr.data.materials.append(m_lcd)

    # Samsung T7 Blue SSD resting at base
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0.24, 0.10, 0.024))
    ssd = bpy.context.active_object
    ssd.scale = (0.17, 0.11, 0.026)
    ssd.rotation_euler = (0, 0, 0.35)
    add_bevel(ssd, 0.008, 2)
    ssd.data.materials.append(m_ssd)

    export_glb("hero_zv_e1_rig.glb")


# ------------------------------------------------------------------
# 5. hero_clock_24h.glb — Monumental Split Night/Day Bronze Clock with Painted Dial Texture
# ------------------------------------------------------------------
def build_clock_24h():
    reset_scene()
    m_brass = make_mat("Brass", (0.88, 0.70, 0.36), roughness=0.22, metallic=0.92, clearcoat=0.3)
    m_amber_glow = make_mat("AmberGlow", (1.0, 0.70, 0.24), roughness=0.18, emission=(1.0, 0.68, 0.20), emission_strength=2.8)
    m_cyan_glow = make_mat("CyanGlow", (0.35, 0.80, 0.98), roughness=0.18, emission=(0.35, 0.78, 0.98), emission_strength=1.8)

    # Custom high-contrast Night (Left Indigo + Amber Glow) / Day (Right Overcast Slate) Dial Face
    def dial_px(u, v, x, y):
        dx, dy = u - 0.5, v - 0.5
        r = math.hypot(dx, dy)
        if r > 0.48:
            return (0.12, 0.10, 0.08)
        is_day = dx > 0.0
        if is_day:
            # Overcast noon slate-silver gradient
            base = (0.58 - r * 0.22, 0.66 - r * 0.20, 0.74 - r * 0.16)
        else:
            # Deep Keelung midnight indigo with subtle warm amber arc near 02:15
            base = (0.04 + r * 0.05, 0.08 + r * 0.08, 0.18 + r * 0.12)
        # Concentric brass chapter ring
        if 0.41 <= r <= 0.43 or 0.28 <= r <= 0.292:
            return (0.85, 0.68, 0.34)
        # Center horizon meridian
        if abs(dx) < 0.006:
            return (0.88, 0.70, 0.36)
        return base
    m_dial = make_tex_mat("ClockDial", 256, 256, dial_px, roughness=0.35, metallic=0.18, clearcoat=0.6)

    bpy.ops.mesh.primitive_torus_add(major_radius=1.0, minor_radius=0.078, major_segments=48, minor_segments=16, location=(0, 0, 1.08))
    bezel = bpy.context.active_object
    bezel.rotation_euler = (math.pi / 2, 0, 0)
    smooth_shade(bezel)
    bezel.data.materials.append(m_brass)

    bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=0.95, depth=0.07, location=(0, -0.02, 1.08))
    backing = bpy.context.active_object
    backing.rotation_euler = (math.pi / 2, 0, 0)
    backing.data.materials.append(m_brass)

    bpy.ops.mesh.primitive_circle_add(vertices=48, radius=0.94, fill_type="NGON", location=(0, 0.025, 1.08))
    face = bpy.context.active_object
    face.rotation_euler = (math.pi / 2, 0, 0)
    me = face.data
    me.uv_layers.new(name="UVMap")
    uv_l = me.uv_layers.active.data
    for poly in me.polygons:
        for li in poly.loop_indices:
            co = me.vertices[me.loops[li].vertex_index].co
            uv_l[li].uv = (co.x / 1.88 + 0.5, co.y / 1.88 + 0.5)
    face.data.materials.append(m_dial)

    # 12 glowing hour markers
    for h in range(12):
        ang = (h / 12.0) * math.tau
        hx = math.sin(ang) * 0.77
        hz = 1.08 + math.cos(ang) * 0.77
        bpy.ops.mesh.primitive_cube_add(size=1, location=(hx, 0.055, hz))
        pip = bpy.context.active_object
        pip.scale = (0.048 if h % 3 == 0 else 0.024, 0.028, 0.12 if h % 3 == 0 else 0.065)
        pip.rotation_euler = (0, ang, 0)
        pip.data.materials.append(m_amber_glow if h in (0, 1, 2, 3, 11) else m_cyan_glow)

    # Brass hub + sculpted hands pointing 02:15
    bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=0.085, depth=0.10, location=(0, 0.06, 1.08))
    hub = bpy.context.active_object
    hub.rotation_euler = (math.pi / 2, 0, 0)
    smooth_shade(hub)
    hub.data.materials.append(m_brass)

    bpy.ops.mesh.primitive_cube_add(size=1, location=(0.18, 0.085, 1.24))
    hh = bpy.context.active_object
    hh.scale = (0.055, 0.022, 0.48)
    hh.rotation_euler = (0, -0.82, 0)
    hh.data.materials.append(m_amber_glow)

    bpy.ops.mesh.primitive_cube_add(size=1, location=(0.30, 0.095, 1.08))
    mh = bpy.context.active_object
    mh.scale = (0.64, 0.02, 0.036)
    mh.data.materials.append(m_brass)

    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 0.06))
    stand = bpy.context.active_object
    stand.scale = (0.88, 0.38, 0.12)
    add_bevel(stand, 0.02, 2)
    stand.data.materials.append(m_brass)

    export_glb("hero_clock_24h.glb")


# ------------------------------------------------------------------
# 6. hero_handtruck.glb — Industrial Market Fish Trolley with Strapped Crates
# ------------------------------------------------------------------
def build_handtruck():
    reset_scene()
    m_steel = make_mat("Steel", (0.28, 0.35, 0.44), roughness=0.28, metallic=0.88)
    m_rubber = make_mat("Rubber", (0.05, 0.06, 0.07), roughness=0.86)
    m_amber = make_mat("AmberHub", (0.98, 0.62, 0.16), roughness=0.22, emission=(0.95, 0.55, 0.14), emission_strength=1.8)
    m_foam = make_mat("CrateFoam", (0.90, 0.93, 0.96), roughness=0.68)
    m_blue = make_mat("BlueCrate", (0.14, 0.44, 0.70), roughness=0.42, metallic=0.08)

    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 0.18))
    deck = bpy.context.active_object
    deck.scale = (0.88, 1.40, 0.065)
    add_bevel(deck, 0.012, 2)
    deck.data.materials.append(m_steel)

    for wx in (-0.34, 0.34):
        for wy in (-0.52, 0.52):
            bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=0.092, depth=0.065, location=(wx, wy, 0.092))
            whl = bpy.context.active_object
            whl.rotation_euler = (0, math.pi / 2, 0)
            smooth_shade(whl)
            whl.data.materials.append(m_rubber)
            bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.044, depth=0.076, location=(wx, wy, 0.092))
            hub = bpy.context.active_object
            hub.rotation_euler = (0, math.pi / 2, 0)
            hub.data.materials.append(m_amber)

    for hx in (-0.36, 0.36):
        bpy.ops.mesh.primitive_cylinder_add(vertices=14, radius=0.022, depth=0.92, location=(hx, -0.64, 0.64))
        post = bpy.context.active_object
        smooth_shade(post)
        post.data.materials.append(m_steel)
    bpy.ops.mesh.primitive_cylinder_add(vertices=14, radius=0.025, depth=0.76, location=(0, -0.64, 1.09))
    bar = bpy.context.active_object
    bar.rotation_euler = (0, math.pi / 2, 0)
    smooth_shade(bar)
    bar.data.materials.append(m_amber)

    for cz, mat in [(0.42, m_blue), (0.82, m_foam), (1.18, m_foam)]:
        bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0.04, cz))
        cr = bpy.context.active_object
        cr.scale = (0.76, 1.05, 0.36)
        add_bevel(cr, 0.018, 2)
        cr.data.materials.append(mat)

    export_glb("hero_handtruck.glb")


# ------------------------------------------------------------------
# 7. hero_cinema_reel.glb — 35mm Documentary Editing Lightbox with Contact Sheet & Brass Reels
# ------------------------------------------------------------------
def build_cinema_reel():
    reset_scene()
    m_brass = make_mat("Brass", (0.88, 0.70, 0.36), roughness=0.22, metallic=0.92)
    m_dark = make_mat("DarkSteel", (0.10, 0.12, 0.16), roughness=0.36, metallic=0.80)
    m_film = make_mat("FilmStrip", (0.12, 0.08, 0.06), roughness=0.20, metallic=0.25)

    # Glowing contact-sheet lightbox texture (35mm film frames laid on warm light table!)
    def light_px(u, v, x, y):
        # Warm backlit glass table
        r, g, b = 1.0, 0.90, 0.68
        # Two horizontal 35mm film strips with dark frames & sprocket holes
        if (0.20 <= v <= 0.42) or (0.58 <= v <= 0.80):
            lv = (v - 0.20) / 0.22 if v < 0.5 else (v - 0.58) / 0.22
            if lv < 0.14 or lv > 0.86:
                # Sprocket margin
                if (int(u * 24) % 2) == 0:
                    return (0.98, 0.88, 0.65)
                return (0.08, 0.06, 0.05)
            frame_u = (u * 5.0) % 1.0
            if frame_u < 0.08 or frame_u > 0.92:
                return (0.07, 0.05, 0.04)
            # Miniature warm/cool documentary frames
            return (0.28 + 0.35 * frame_u, 0.24 + 0.18 * lv, 0.22 + 0.26 * (1 - frame_u))
        return (r, g, b)
    m_light = make_tex_mat("ContactSheet", 256, 160, light_px, roughness=0.10, emission_strength=2.0, clearcoat=0.85)

    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 0.18))
    base = bpy.context.active_object
    base.scale = (1.48, 0.94, 0.32)
    add_bevel(base, 0.022, 2)
    base.data.materials.append(m_dark)

    bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 0.04, 0.345))
    glow = bpy.context.active_object
    glow.scale = (1.20, 0.66, 1.0)
    glow.data.materials.append(m_light)

    for rx in (-0.42, 0.42):
        bpy.ops.mesh.primitive_cylinder_add(vertices=14, radius=0.03, depth=0.58, location=(rx, -0.32, 0.58))
        post = bpy.context.active_object
        post.data.materials.append(m_dark)

        for fy in (-0.24, -0.38):
            bpy.ops.mesh.primitive_torus_add(major_radius=0.34, minor_radius=0.022, major_segments=32, minor_segments=10, location=(rx, fy, 0.88))
            rim = bpy.context.active_object
            rim.rotation_euler = (math.pi / 2, 0, 0)
            smooth_shade(rim)
            rim.data.materials.append(m_brass)
            for sp in range(5):
                ang = (sp / 5.0) * math.tau
                bpy.ops.mesh.primitive_cube_add(size=1, location=(rx + math.cos(ang) * 0.16, fy, 0.88 + math.sin(ang) * 0.16))
                spoke = bpy.context.active_object
                spoke.scale = (0.32, 0.015, 0.045)
                spoke.rotation_euler = (0, -ang, 0)
                spoke.data.materials.append(m_brass)

        bpy.ops.mesh.primitive_cylinder_add(vertices=28, radius=0.25, depth=0.11, location=(rx, -0.31, 0.88))
        spool = bpy.context.active_object
        spool.rotation_euler = (math.pi / 2, 0, 0)
        smooth_shade(spool)
        spool.data.materials.append(m_film)

    bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=0.095, depth=0.12, location=(0.28, 0.12, 0.41))
    loupe = bpy.context.active_object
    smooth_shade(loupe)
    loupe.data.materials.append(m_brass)

    export_glb("hero_cinema_reel.glb")


if __name__ == "__main__":
    build_auction_crate()
    build_arcade_bay()
    build_fishing_boat()
    build_zv_e1_rig()
    build_clock_24h()
    build_handtruck()
    build_cinema_reel()
    print("ALL_7_HIGHCRAFT_BLENDER_GLBS_DONE")
