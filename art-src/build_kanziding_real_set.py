"""
Build Photorealistic Keelung Kanziding 3D Set Pieces in Blender 5.3.1 (Cycles Metal GPU AO Bake):
  1. hero_arcade_bay.glb    (2K Poly Haven red bricks + power_box_01 + caged_hanging_light + 3D corrugated 鐵捲門 + 義隆魚行 signboard)
  2. hero_auction_crate.glb (Molded EPS styrofoam crate + tex_fish_ice_top.jpg wet 現流仔 ice bed + 3D fish + Poly Haven red/blue plastic crates + draped towel)
  3. hero_handtruck.glb     (Poly Haven industrial_storage_cart + stacked styrofoam ice boxes + blue plastic_crate_02)
  4. hero_market_clutter.glb(Ambient street cluster: styrofoam boxes + red/blue plastic crates + wooden_crate_01 + plastic_monobloc_chair_01)

All raw intermediates stay in /Volumes/T7 ＢＬＵＥ/kanziding_real_v3_cache/raw_3d/; optimized WebP GLBs go to deck/assets/.
"""
import math
import os
import subprocess
from pathlib import Path
import bpy
import bmesh
from mathutils import Vector, Matrix

PH_DIR = Path("/Volumes/T7 ＢＬＵＥ/kanziding_real_v3_cache/polyhaven")
CARDS_DIR = Path("/Volumes/T7 ＢＬＵＥ/kanziding_real_v3_cache/cards")
RAW_OUT = Path("/Volumes/T7 ＢＬＵＥ/kanziding_real_v3_cache/raw_3d")
ASSETS_OUT = Path(os.path.expanduser("~/.gemini/antigravity/scratch/kanziding-deck-real-v3/deck/assets"))
TMP_TEX = Path("/tmp/kz_pbr_cache/textures") if Path("/tmp/kz_pbr_cache/textures").exists() else PH_DIR

RAW_OUT.mkdir(parents=True, exist_ok=True)
ASSETS_OUT.mkdir(parents=True, exist_ok=True)


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def setup_cycles_metal(scene, samples=48):
    scene.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "METAL"
    prefs.get_devices()
    metal_found = False
    for d in prefs.devices:
        d.use = (d.type == "METAL")
        if d.type == "METAL":
            metal_found = True
    scene.cycles.device = "GPU" if metal_found else "CPU"
    scene.cycles.samples = samples
    scene.cycles.use_denoising = False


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


def make_pbr_img_mat(name, diff_path, nor_path=None, rough_path=None, roughness=0.75, metallic=0.0, clearcoat=0.0, nor_str=0.6, tint=None, emit_str=0.0):
    mat = bpy.data.materials.new(name=name)
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Metallic"].default_value = metallic
    if clearcoat > 0 and "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = clearcoat
        bsdf.inputs["Coat Roughness"].default_value = 0.08

    if diff_path and Path(diff_path).exists():
        img = bpy.data.images.load(str(diff_path))
        tex = nt.nodes.new("ShaderNodeTexImage")
        tex.image = img
        if tint is not None:
            mix = nt.nodes.new("ShaderNodeMix")
            mix.data_type = "RGBA"
            mix.blend_type = "MULTIPLY"
            mix.inputs["Factor"].default_value = 0.85
            mix.inputs[7].default_value = (*tint, 1.0)
            nt.links.new(tex.outputs["Color"], mix.inputs[6])
            nt.links.new(mix.outputs[2], bsdf.inputs["Base Color"])
        else:
            nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
        if emit_str > 0:
            nt.links.new(tex.outputs["Color"], bsdf.inputs["Emission Color"])
            bsdf.inputs["Emission Strength"].default_value = emit_str

    if rough_path and Path(rough_path).exists():
        r_img = bpy.data.images.load(str(rough_path))
        r_img.colorspace_settings.name = "Non-Color"
        r_tex = nt.nodes.new("ShaderNodeTexImage")
        r_tex.image = r_img
        nt.links.new(r_tex.outputs["Color"], bsdf.inputs["Roughness"])
    else:
        bsdf.inputs["Roughness"].default_value = roughness

    if nor_path and Path(nor_path).exists():
        n_img = bpy.data.images.load(str(nor_path))
        n_img.colorspace_settings.name = "Non-Color"
        n_tex = nt.nodes.new("ShaderNodeTexImage")
        n_tex.image = n_img
        nmap = nt.nodes.new("ShaderNodeNormalMap")
        nmap.inputs["Strength"].default_value = nor_str
        nt.links.new(n_tex.outputs["Color"], nmap.inputs["Color"])
        nt.links.new(nmap.outputs["Normal"], bsdf.inputs["Normal"])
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


def box_project_world_uv(obj, scale=0.52):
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


def import_ph_model(model_id: str, loc=(0, 0, 0), rot=(0, 0, 0), scale=1.0, tint=None):
    gltf_path = PH_DIR / "models" / model_id / f"{model_id}.gltf"
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(gltf_path))
    imported = [o for o in bpy.data.objects if o not in before]
    roots = [o for o in imported if o.parent is None]
    for r in roots:
        r.location = Vector(loc)
        r.rotation_euler = rot
        r.scale = (scale, scale, scale)
    if tint is not None:
        for o in imported:
            if o.type != "MESH":
                continue
            for slot in o.material_slots:
                m = slot.material
                if m and m.use_nodes:
                    m_copy = m.copy()
                    nt = m_copy.node_tree
                    bsdf = next((n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"), None)
                    if bsdf and bsdf.inputs["Base Color"].is_linked:
                        src_sock = bsdf.inputs["Base Color"].links[0].from_socket
                        mix = nt.nodes.new("ShaderNodeMix")
                        mix.data_type = "RGBA"
                        mix.blend_type = "MULTIPLY"
                        mix.inputs["Factor"].default_value = 0.88
                        mix.inputs[7].default_value = (*tint, 1.0)
                        nt.links.new(src_sock, mix.inputs[6])
                        nt.links.new(mix.outputs[2], bsdf.inputs["Base Color"])
                    slot.material = m_copy
    return imported


def bake_ao_and_export(stem: str, ao_res=1024, ao_dist=0.85, tex_size=1024):
    scene = bpy.context.scene
    setup_cycles_metal(scene, samples=48)
    meshes = [o for o in scene.objects if o.type == "MESH"]
    for o in meshes:
        me = o.data
        if not me.uv_layers:
            me.uv_layers.new(name="UVMap")
        if "UV_Bake" not in me.uv_layers:
            me.uv_layers.new(name="UV_Bake")
        me.uv_layers.active = me.uv_layers["UV_Bake"]

    bpy.ops.object.select_all(action="DESELECT")
    for o in meshes:
        o.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.018)
    bpy.ops.object.mode_set(mode="OBJECT")

    ao_img = bpy.data.images.new(f"{stem}_AO", width=ao_res, height=ao_res)
    for m in bpy.data.materials:
        if not m.use_nodes:
            continue
        nt = m.node_tree
        for n in nt.nodes:
            n.select = False
        t = nt.nodes.new("ShaderNodeTexImage")
        t.name = "Baked_AO_Tex"
        t.image = ao_img
        nt.nodes.active = t
        t.select = True

    world = bpy.data.worlds.new("AO_World")
    scene.world = world
    world.light_settings.distance = ao_dist
    bpy.ops.object.bake(type="AO", use_clear=True, margin=4)

    ng = bpy.data.node_groups.get("glTF Material Output")
    if ng is None:
        ng = bpy.data.node_groups.new("glTF Material Output", "ShaderNodeTree")
        ng.interface.new_socket(name="Occlusion", in_out="INPUT", socket_type="NodeSocketFloat")

    for m in bpy.data.materials:
        if not m.use_nodes:
            continue
        nt = m.node_tree
        ao_tex = nt.nodes.get("Baked_AO_Tex")
        if not ao_tex:
            continue
        uvn = nt.nodes.new("ShaderNodeUVMap")
        uvn.uv_map = "UV_Bake"
        nt.links.new(uvn.outputs["UV"], ao_tex.inputs["Vector"])
        gnode = nt.nodes.new("ShaderNodeGroup")
        gnode.node_tree = ng
        nt.links.new(ao_tex.outputs["Color"], gnode.inputs["Occlusion"])

    for o in meshes:
        o.data.uv_layers.active = o.data.uv_layers[0]

    raw_path = RAW_OUT / f"{stem}_set_raw.glb"
    bpy.ops.export_scene.gltf(
        filepath=str(raw_path),
        export_format="GLB",
        export_apply=True,
        export_yup=True,
        export_materials="EXPORT",
    )
    final_path = ASSETS_OUT / f"{stem}.glb"
    subprocess.run(
        [
            "/Users/leejast/.local/bin/gltf-transform", "optimize",
            str(raw_path), str(final_path),
            "--simplify", "false",
            "--compress", "false",
            "--texture-compress", "webp",
            "--texture-size", str(tex_size),
        ],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.PIPE,
    )
    print(f"REAL_SET_OK {stem:22s}: {raw_path.stat().st_size//1024}KB -> {final_path.stat().st_size//1024}KB", flush=True)


# ------------------------------------------------------------------
# Shared geometry helpers (styrofoam box, fish, towel)
# ------------------------------------------------------------------
def make_styrofoam_box(loc, rot_z, m_foam, m_rib, m_ice_fish=None, m_tape=None, open_top=True):
    """Molded Taiwanese EPS styrofoam fish box (保麗龍箱) with lip ribs & parcel tape."""
    x0, y0, z0 = loc
    objs = []
    # Base floor
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x0, y0, z0 + 0.04))
    bot = bpy.context.active_object
    bot.scale = (0.72, 0.48, 0.06)
    add_bevel(bot, 0.01, 2)
    bot.data.materials.append(m_foam)
    objs.append(bot)

    parts = [
        ((0, -0.22, 0.19), (0.72, 0.05, 0.26), m_foam),
        ((0, 0.22, 0.19), (0.72, 0.05, 0.26), m_foam),
        ((-0.34, 0, 0.19), (0.05, 0.48, 0.26), m_foam),
        ((0.34, 0, 0.19), (0.05, 0.48, 0.26), m_foam),
        ((0, -0.23, 0.31), (0.76, 0.036, 0.038), m_rib),
        ((0, 0.23, 0.31), (0.76, 0.036, 0.038), m_rib),
        ((-0.36, 0, 0.31), (0.036, 0.50, 0.038), m_rib),
        ((0.36, 0, 0.31), (0.036, 0.50, 0.038), m_rib),
    ]
    if m_tape:
        parts.append(((0.18, -0.246, 0.18), (0.05, 0.008, 0.18), m_tape))
        parts.append(((-0.18, -0.246, 0.18), (0.05, 0.008, 0.18), m_tape))
    for off, sc, mt in parts:
        bpy.ops.mesh.primitive_cube_add(size=1, location=(x0 + off[0], y0 + off[1], z0 + off[2]))
        p = bpy.context.active_object
        p.scale = sc
        add_bevel(p, 0.007, 2)
        p.data.materials.append(mt)
        objs.append(p)

    if open_top and m_ice_fish:
        bpy.ops.mesh.primitive_grid_add(x_subdivisions=14, y_subdivisions=10, size=1.0, location=(x0, y0, z0 + 0.27))
        ice = bpy.context.active_object
        ice.scale = (0.64, 0.40, 1.0)
        me = ice.data
        uv_l = me.uv_layers.active.data if me.uv_layers else me.uv_layers.new(name="UVMap").data
        for v in me.vertices:
            v.co.z += 0.018 * math.sin(v.co.x * 16.0) * math.cos(v.co.y * 14.0)
        for poly in me.polygons:
            poly.use_smooth = True
            for li in poly.loop_indices:
                co = me.vertices[me.loops[li].vertex_index].co
                uv_l[li].uv = (co.x + 0.5, co.y + 0.5)
        ice.data.materials.append(m_ice_fish)
        objs.append(ice)
    elif not open_top:
        bpy.ops.mesh.primitive_cube_add(size=1, location=(x0, y0, z0 + 0.34))
        lid = bpy.context.active_object
        lid.scale = (0.76, 0.50, 0.045)
        add_bevel(lid, 0.01, 2)
        lid.data.materials.append(m_rib)
        objs.append(lid)

    if abs(rot_z) > 1e-4:
        pivot = Vector((x0, y0, z0))
        rot_m = Matrix.Translation(pivot) @ Matrix.Rotation(rot_z, 4, "Z") @ Matrix.Translation(-pivot)
        for o in objs:
            o.matrix_world = rot_m @ o.matrix_world


def mat_mackerel():
    def px(u, v, x, y):
        stripe = math.sin(u * 40.0 + math.sin(v * 14.0) * 1.6) * 0.5 + 0.5
        if v > 0.50:
            t = min(1.0, (v - 0.50) / 0.50)
            bar = 0.55 + 0.45 * stripe
            return ((0.65 * (1 - t) + 0.10 * t) * bar, (0.76 * (1 - t) + 0.24 * t) * bar, (0.86 * (1 - t) + 0.46 * t) * bar)
        sh = 0.92 + 0.08 * math.sin(u * 55.0) * math.cos(v * 55.0)
        return (0.78 * sh, 0.84 * sh, 0.90 * sh)
    return make_tex_mat("MackerelSkin", 256, 128, px, roughness=0.12, metallic=0.80, clearcoat=0.90)


def mat_towel():
    def px(u, v, x, y):
        weave = 0.93 + 0.07 * ((x + y) % 2)
        is_red = ((x % 32) < 10) or (16 <= y <= 25) or (31 <= y <= 36) or (220 <= y <= 225) or (230 <= y <= 240)
        if is_red:
            return (0.72 * weave, 0.14 * weave, 0.12 * weave)
        return (0.92 * weave, 0.89 * weave, 0.82 * weave)
    return make_tex_mat("TowelStriped", 256, 256, px, roughness=0.88, metallic=0.0)


def create_fish(name, loc, rot_z, scale_f, mat_body, mat_eye):
    bm = bmesh.new()
    stations = [
        (0.34, 0.008, 0.014, 0.00), (0.28, 0.036, 0.056, 0.004), (0.18, 0.060, 0.095, 0.008),
        (0.05, 0.068, 0.108, 0.008), (-0.08, 0.055, 0.088, 0.005), (-0.20, 0.032, 0.052, 0.002),
        (-0.30, 0.016, 0.026, 0.00), (-0.38, 0.008, 0.062, 0.00), (-0.44, 0.004, 0.095, 0.00),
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

    world_m = Matrix.Translation(loc) @ Matrix.Rotation(rot_z, 4, "Z") @ Matrix.Rotation(1.18, 4, "X") @ Matrix.Scale(scale_f, 4)
    for side in (-1, 1):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=8, radius=0.017 * scale_f, location=world_m @ Vector((0.23, 0.044 * side, 0.025)))
        eye = bpy.context.active_object
        smooth_shade(eye)
        eye.data.materials.append(mat_eye)


# ------------------------------------------------------------------
# 1. hero_arcade_bay.glb
# ------------------------------------------------------------------
def build_real_arcade():
    reset_scene()
    m_brick = make_pbr_img_mat(
        "TaiwanRedBrick2K",
        PH_DIR / "brick_2k/Diffuse.jpg",
        PH_DIR / "brick_2k/nor_gl.jpg",
        PH_DIR / "brick_2k/Rough.jpg",
        nor_str=0.68,
    )
    m_stone = make_mat("WetGranitePlinth", (0.14, 0.17, 0.21), roughness=0.58, metallic=0.04, clearcoat=0.35)
    m_timber = make_pbr_img_mat(
        "ArcadeTimber",
        TMP_TEX / "wood/Diffuse.jpg" if (TMP_TEX / "wood/Diffuse.jpg").exists() else None,
        TMP_TEX / "wood/nor_gl.jpg" if (TMP_TEX / "wood/nor_gl.jpg").exists() else None,
        TMP_TEX / "wood/Rough.jpg" if (TMP_TEX / "wood/Rough.jpg").exists() else None,
        roughness=0.76, nor_str=0.42,
    )
    m_shutter = make_mat("CorrugatedShutter", (0.14, 0.22, 0.19), roughness=0.52, metallic=0.68)
    m_tile = make_mat("ShopTileGlow", (0.86, 0.84, 0.78), roughness=0.28, emission=(1.0, 0.80, 0.50), emission_strength=0.45)
    m_sign = make_pbr_img_mat("YilongSign", CARDS_DIR / "tex_signboard_yilong.png", roughness=0.35, emit_str=0.55)
    m_conduit = make_mat("SteelConduit", (0.28, 0.31, 0.35), roughness=0.34, metallic=0.88)
    m_bulb = make_mat("HalogenBulb", (1.0, 0.90, 0.70), roughness=0.05, emission=(1.0, 0.74, 0.34), emission_strength=4.5)

    # Granite plinth + 2K red-brick pier
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, -1.8, 0.14))
    p_bot = bpy.context.active_object; p_bot.scale = (0.64, 0.64, 0.28); add_bevel(p_bot, 0.022, 2); p_bot.data.materials.append(m_stone)
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, -1.8, 0.44))
    plinth = bpy.context.active_object; plinth.scale = (0.56, 0.56, 0.34); add_bevel(plinth, 0.020, 2); plinth.data.materials.append(m_stone)
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, -1.8, 2.00))
    pillar = bpy.context.active_object; pillar.scale = (0.48, 0.48, 2.82); add_bevel(pillar, 0.015, 2); box_project_world_uv(pillar, 0.52); pillar.data.materials.append(m_brick)
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, -1.8, 3.45))
    cap = bpy.context.active_object; cap.scale = (0.60, 0.60, 0.14); add_bevel(cap, 0.018, 2); cap.data.materials.append(m_stone)

    # Electrical power box & conduit mounted on brick pillar
    import_ph_model("power_box_01", loc=(-0.24, -1.80, 1.62), rot=(0, 0, -math.pi / 2), scale=0.68)
    for cz, ch in [(2.60, 1.65), (0.95, 0.85)]:
        bpy.ops.mesh.primitive_cylinder_add(vertices=10, radius=0.016, depth=ch, location=(-0.25, -1.73, cz))
        c = bpy.context.active_object; smooth_shade(c); c.data.materials.append(m_conduit)

    # Brick arch voussoirs + frieze
    arch_segs, arch_r = 13, 1.56
    for i in range(arch_segs):
        ang = math.pi - (i + 0.5) * (math.pi / arch_segs)
        vy, vz = math.cos(ang) * arch_r, 2.68 + math.sin(ang) * 1.18
        bpy.ops.mesh.primitive_cube_add(size=1, location=(0, vy, vz))
        v_obj = bpy.context.active_object
        is_key = (i == arch_segs // 2)
        v_obj.scale = (0.50 if is_key else 0.46, 0.34, 0.44 if is_key else 0.36)
        v_obj.rotation_euler = (-(ang - math.pi / 2), 0, 0)
        add_bevel(v_obj, 0.012, 2); box_project_world_uv(v_obj, 0.52)
        v_obj.data.materials.append(m_stone if is_key else m_brick)

    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 4.10))
    frieze = bpy.context.active_object; frieze.scale = (0.48, 3.60, 0.52); add_bevel(frieze, 0.012, 2); box_project_world_uv(frieze, 0.52); frieze.data.materials.append(m_brick)

    # Timber ceiling + rafters
    bpy.ops.mesh.primitive_cube_add(size=1, location=(1.28, 0, 4.28))
    deck = bpy.context.active_object; deck.scale = (2.85, 3.60, 0.12); box_project_world_uv(deck, 0.7); deck.data.materials.append(m_timber)
    for ry in (-1.35, -0.45, 0.45, 1.35):
        bpy.ops.mesh.primitive_cube_add(size=1, location=(1.28, ry, 4.12))
        rf = bpy.context.active_object; rf.scale = (2.70, 0.14, 0.20); add_bevel(rf, 0.01, 2); box_project_world_uv(rf, 0.8); rf.data.materials.append(m_timber)

    # Shophouse rear tiled glowing interior + half-open 3D corrugated metal shutter (鐵捲門) + signboard
    bpy.ops.mesh.primitive_cube_add(size=1, location=(2.66, 0, 2.15))
    bw = bpy.context.active_object; bw.scale = (0.12, 3.60, 4.30); bw.data.materials.append(m_tile)

    for si in range(18):
        sz = 1.65 + si * 0.078
        bpy.ops.mesh.primitive_cylinder_add(vertices=10, radius=0.032, depth=3.40, location=(2.48, 0, sz))
        slat = bpy.context.active_object
        slat.rotation_euler = (math.pi / 2, 0, 0)
        slat.scale = (0.6, 1.0, 1.0)
        smooth_shade(slat)
        slat.data.materials.append(m_shutter)

    # Weathered Taiwanese fish-house signboard facing -X (toward street)
    bpy.ops.mesh.primitive_plane_add(size=1.0, location=(2.38, 0, 3.35), rotation=(math.pi / 2, 0, -math.pi / 2))
    sign = bpy.context.active_object
    sign.scale = (2.75, 0.84, 1.0)
    sign.data.materials.append(m_sign)

    # Photoscanned caged hanging industrial halogen light + bulb
    import_ph_model("caged_hanging_light", loc=(1.22, 0, 3.85), rot=(0, 0, math.pi / 2), scale=1.05)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=10, radius=0.075, location=(1.22, 0, 3.22))
    smooth_shade(bpy.context.active_object)
    bpy.context.active_object.data.materials.append(m_bulb)

    bake_ao_and_export("hero_arcade_bay", ao_res=1024, ao_dist=1.15, tex_size=1024)


# ------------------------------------------------------------------
# 2. hero_auction_crate.glb
# ------------------------------------------------------------------
def build_real_crate():
    reset_scene()
    m_wood = make_pbr_img_mat(
        "PalletWood",
        TMP_TEX / "wood/Diffuse.jpg" if (TMP_TEX / "wood/Diffuse.jpg").exists() else None,
        TMP_TEX / "wood/nor_gl.jpg" if (TMP_TEX / "wood/nor_gl.jpg").exists() else None,
        roughness=0.80, nor_str=0.45,
    )
    m_foam = make_mat("EPSStryofoam", (0.85, 0.87, 0.90), roughness=0.72, metallic=0.0)
    m_foam_rib = make_mat("EPSRib", (0.76, 0.79, 0.83), roughness=0.78, metallic=0.0)
    m_tape = make_mat("YellowTape", (0.84, 0.66, 0.24), roughness=0.40)
    m_ice_fish = make_pbr_img_mat(
        "RealFishIceBed",
        CARDS_DIR / "tex_fish_ice_top.jpg",
        roughness=0.14, metallic=0.18, clearcoat=0.92, emit_str=0.08,
    )
    m_mackerel = mat_mackerel()
    m_bream = make_mat("SeaBreamSilver", (0.82, 0.86, 0.92), roughness=0.12, metallic=0.84, clearcoat=0.92)
    m_eye = make_mat("FishEye", (0.02, 0.02, 0.03), roughness=0.02, clearcoat=1.0)
    m_brass = make_mat("BrassClip", (0.86, 0.66, 0.32), roughness=0.24, metallic=0.90)
    m_towel = mat_towel()

    # Damp timber pallet
    for i in range(-2, 3):
        bpy.ops.mesh.primitive_cube_add(size=1, location=(0, i * 0.24, 0.09))
        s = bpy.context.active_object; s.scale = (1.66, 0.18, 0.045); add_bevel(s, 0.008, 2); box_project_world_uv(s, 1.0); s.data.materials.append(m_wood)
    for x in (-0.68, 0.0, 0.68):
        bpy.ops.mesh.primitive_cube_add(size=1, location=(x, 0, 0.035))
        r = bpy.context.active_object; r.scale = (0.12, 1.16, 0.07); box_project_world_uv(r, 1.0); r.data.materials.append(m_wood)

    # Large main EPS styrofoam auction box on pallet
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 0.15))
    bot = bpy.context.active_object; bot.scale = (1.42, 0.96, 0.08); add_bevel(bot, 0.014, 2); bot.data.materials.append(m_foam)
    for loc, sc, mt in [
        ((0, -0.44, 0.39), (1.42, 0.085, 0.44), m_foam),
        ((0, 0.44, 0.39), (1.42, 0.085, 0.44), m_foam),
        ((-0.67, 0, 0.39), (0.085, 0.96, 0.44), m_foam),
        ((0.67, 0, 0.39), (0.085, 0.96, 0.44), m_foam),
        ((0, -0.458, 0.595), (1.47, 0.052, 0.058), m_foam_rib),
        ((0, 0.458, 0.595), (1.47, 0.052, 0.058), m_foam_rib),
        ((-0.69, 0, 0.595), (0.052, 0.99, 0.058), m_foam_rib),
        ((0.69, 0, 0.595), (0.052, 0.99, 0.058), m_foam_rib),
        ((-0.36, -0.486, 0.38), (0.08, 0.008, 0.28), m_tape),
        ((0.36, -0.486, 0.38), (0.08, 0.008, 0.28), m_tape),
    ]:
        bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
        w = bpy.context.active_object; w.scale = sc; add_bevel(w, 0.012, 2); w.data.materials.append(mt)

    # Displaced crushed-ice + photorealistic 現流仔 seafood bed inside styrofoam box
    bpy.ops.mesh.primitive_grid_add(x_subdivisions=20, y_subdivisions=14, size=1.0, location=(0, 0, 0.53))
    ib = bpy.context.active_object
    ib.scale = (1.26, 0.80, 1.0)
    me = ib.data
    uv_l = me.uv_layers.active.data if me.uv_layers else me.uv_layers.new(name="UVMap").data
    for v in me.vertices:
        v.co.z += 0.022 * math.sin(v.co.x * 18.0) * math.cos(v.co.y * 14.0)
    for poly in me.polygons:
        poly.use_smooth = True
        for li in poly.loop_indices:
            co = me.vertices[me.loops[li].vertex_index].co
            uv_l[li].uv = (co.x + 0.5, co.y + 0.5)
    ib.data.materials.append(m_ice_fish)

    # 3 Hero 3D glistening fish on top
    create_fish("Fish_Mackerel_A", (-0.22, 0.12, 0.63), 0.22, 1.06, m_mackerel, m_eye)
    create_fish("Fish_Bream_B", (0.10, -0.14, 0.62), -0.30, 0.96, m_bream, m_eye)
    create_fish("Fish_Mackerel_C", (-0.10, -0.22, 0.60), 0.10, 0.88, m_mackerel, m_eye)

    # Grounded draped red-and-white auction towel over right rim
    bm_t = bmesh.new()
    uv_lt = bm_t.loops.layers.uv.new("UVMap")
    t_path = [
        Vector((0.24, -0.05, 0.620)), Vector((0.38, -0.04, 0.630)),
        Vector((0.54, -0.03, 0.634)), Vector((0.68, -0.02, 0.640)),
        Vector((0.735, -0.02, 0.610)), Vector((0.745, -0.02, 0.480)),
        Vector((0.752, -0.02, 0.340)), Vector((0.760, -0.02, 0.225)),
    ]
    rows, cols = len(t_path), 11
    grid = []
    for r, p in enumerate(t_path):
        v = r / (rows - 1)
        row = []
        for c in range(cols):
            u = c / (cols - 1)
            y_off = (u - 0.5) * 0.54
            fold = 0.014 * math.sin(u * math.pi * 4.0 + v * 1.4)
            pt = Vector((p.x, p.y + y_off, p.z + abs(fold))) if r <= 3 else Vector((p.x + abs(fold), p.y + y_off, p.z))
            row.append(bm_t.verts.new(pt))
        grid.append(row)
    for r in range(rows - 1):
        for c in range(cols - 1):
            f = bm_t.faces.new((grid[r][c], grid[r][c + 1], grid[r + 1][c + 1], grid[r + 1][c]))
            f.smooth = True
            for lp, uv in zip(f.loops, [(c / (cols - 1), r / (rows - 1)), ((c + 1) / (cols - 1), r / (rows - 1)), ((c + 1) / (cols - 1), (r + 1) / (rows - 1)), (c / (cols - 1), (r + 1) / (rows - 1))]):
                lp[uv_lt].uv = uv
    bmesh.ops.recalc_face_normals(bm_t, faces=bm_t.faces)
    me_t = bpy.data.meshes.new("GroundedTowel")
    bm_t.to_mesh(me_t)
    bm_t.free()
    towel = bpy.data.objects.new("GroundedTowel", me_t)
    bpy.context.collection.objects.link(towel)
    towel.data.materials.append(m_towel)
    towel.modifiers.new(name="Solidify", type="SOLIDIFY").thickness = 0.012
    sub = towel.modifiers.new(name="Subsurf", type="SUBSURF"); sub.levels = 1; sub.render_levels = 1

    bpy.ops.mesh.primitive_cube_add(size=1, location=(0.24, -0.475, 0.625))
    clip = bpy.context.active_object; clip.scale = (0.20, 0.035, 0.11); add_bevel(clip, 0.006, 2); clip.data.materials.append(m_brass)

    # Flanked by Poly Haven photoscanned red & blue Taiwanese market plastic fish baskets!
    import_ph_model("plastic_crate_01", loc=(-1.05, 0.10, 0.0), rot=(0, 0, 0.25), scale=1.25, tint=(0.82, 0.16, 0.14))
    import_ph_model("plastic_crate_02", loc=(1.08, 0.18, 0.0), rot=(0, 0, -0.32), scale=1.18, tint=(0.14, 0.38, 0.78))

    bake_ao_and_export("hero_auction_crate", ao_res=1024, ao_dist=0.75, tex_size=1024)


# ------------------------------------------------------------------
# 3. hero_handtruck.glb
# ------------------------------------------------------------------
def build_real_handtruck():
    reset_scene()
    m_foam = make_mat("EPSStryofoam", (0.86, 0.88, 0.90), roughness=0.72)
    m_rib = make_mat("EPSRib", (0.76, 0.79, 0.83), roughness=0.78)
    m_tape = make_mat("YellowTape", (0.84, 0.66, 0.24), roughness=0.40)

    import_ph_model("industrial_storage_cart", loc=(0, 0, 0), rot=(0, 0, 0), scale=0.88)
    make_styrofoam_box((0.0, 0.0, 0.24), 0.0, m_foam, m_rib, m_tape=m_tape, open_top=False)
    make_styrofoam_box((0.0, 0.0, 0.60), 0.03, m_foam, m_rib, m_tape=m_tape, open_top=False)
    import_ph_model("plastic_crate_02", loc=(0.0, 0.0, 0.96), rot=(0, 0, 0.04), scale=1.12, tint=(0.14, 0.38, 0.78))

    bake_ao_and_export("hero_handtruck", ao_res=512, ao_dist=0.70, tex_size=1024)


# ------------------------------------------------------------------
# 4. hero_market_clutter.glb (New ambient Xiao 1st Road fish-crate cluster)
# ------------------------------------------------------------------
def build_real_market_clutter():
    reset_scene()
    m_foam = make_mat("EPSStryofoam", (0.85, 0.87, 0.90), roughness=0.72)
    m_rib = make_mat("EPSRib", (0.75, 0.78, 0.82), roughness=0.78)
    m_tape = make_mat("YellowTape", (0.84, 0.66, 0.24), roughness=0.40)
    m_ice_fish = make_pbr_img_mat(
        "RealFishIceBed",
        CARDS_DIR / "tex_fish_ice_top.jpg",
        roughness=0.14, metallic=0.18, clearcoat=0.92, emit_str=0.06,
    )

    make_styrofoam_box((0.0, 0.0, 0.0), 0.12, m_foam, m_rib, m_tape=m_tape, open_top=False)
    make_styrofoam_box((0.02, -0.01, 0.36), -0.06, m_foam, m_rib, m_ice_fish=m_ice_fish, m_tape=m_tape, open_top=True)
    make_styrofoam_box((0.82, 0.18, 0.0), -0.25, m_foam, m_rib, m_ice_fish=m_ice_fish, m_tape=m_tape, open_top=True)

    import_ph_model("plastic_crate_01", loc=(-0.72, -0.15, 0.0), rot=(0, 0, 0.35), scale=1.22, tint=(0.82, 0.16, 0.14))
    import_ph_model("plastic_crate_02", loc=(-0.74, -0.14, 0.31), rot=(0, 0, -0.15), scale=1.18, tint=(0.14, 0.38, 0.78))
    import_ph_model("wooden_crate_01", loc=(0.88, -0.52, 0.0), rot=(0, 0, 0.42), scale=0.88)
    import_ph_model("plastic_monobloc_chair_01", loc=(-1.35, 0.45, 0.0), rot=(0, 0, -0.85), scale=0.95)

    bake_ao_and_export("hero_market_clutter", ao_res=1024, ao_dist=0.80, tex_size=1024)


if __name__ == "__main__":
    build_real_arcade()
    build_real_crate()
    build_real_handtruck()
    build_real_market_clutter()
    print("ALL_REAL_KANZIDING_SETS_DONE", flush=True)
