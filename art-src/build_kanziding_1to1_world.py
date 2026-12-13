"""
Build 1:1 Scale Keelung Xiao 1st Road (Kanziding Fish Market) Full-3D Assets in Blender 5.3.1 (Metal GPU AO Bake):
  1. hero_shophouse_3f_a.glb   (3-story Taiwanese brick/concrete shophouse bay A: 義隆現流魚行, 3.8m W x 10.4m H)
  2. hero_shophouse_3f_b.glb   (3-story Taiwanese tile/terrazzo shophouse bay B: 順發海產 & 慶安水產 + 孝一路 road sign, 3.8m W x 10.0m H)
  3. hero_shutter_door.glb     (Corrugated steel roller shutter door with side tracks, animated in daynight 13:00 scene)
  4. hero_taiwan_truck.glb     (Classic Taiwanese 3.5T blue flatbed truck 發財車 loaded with EPS ice boxes & fish crates)
  5. hero_reefer_truck.glb     (White refrigerated seafood cargo truck with chiller unit & icy rear fish boxes)
  6. hero_hanging_scale.glb    (Traditional Taiwanese brass/iron market hanging scale + fresh mackerel)
  7. hero_dawn_wash_set.glb    (05:30 dawn washdown hose/broom/bucket + breakfast table & hot soup pot)
  8. hero_archive_rack.glb     (Field archive metal rack, wooden desk, lamp, ZV-E1 monitor & 7 3D research binders)

Raw intermediates stay on external SSD /Volumes/T7 ＢＬＵＥ/kanziding_real_v3_cache/v4_1to1_cache/raw_3d/;
final WebP-compressed GLBs export to kanziding-deck-1to1-v4/deck/assets/.
"""
from __future__ import annotations
import math
import os
import subprocess
from pathlib import Path
import bpy
import bmesh
from mathutils import Vector, Matrix

CACHE_BASE = Path("/Volumes/T7 ＢＬＵＥ/kanziding_real_v3_cache")
PH_MODELS = CACHE_BASE / "polyhaven" / "models"
PH_BRICK = CACHE_BASE / "polyhaven" / "brick_2k"
V4_PH_TEX = CACHE_BASE / "v4_1to1_cache" / "polyhaven"
V4_TEX = CACHE_BASE / "v4_1to1_cache" / "textures"
CARDS_DIR = CACHE_BASE / "cards"
RAW_OUT = CACHE_BASE / "v4_1to1_cache" / "raw_3d"
ASSETS_OUT = Path(os.path.expanduser("~/.gemini/antigravity/scratch/kanziding-deck-1to1-v4/deck/assets"))

RAW_OUT.mkdir(parents=True, exist_ok=True)
ASSETS_OUT.mkdir(parents=True, exist_ok=True)


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def setup_cycles_metal(scene, samples=32):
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


def find_tex(folder: Path, prefix: str):
    if not folder.exists():
        return None
    for ext in ("jpg", "png"):
        p = folder / f"{prefix}.{ext}"
        if p.exists():
            return p
    return None


def make_pbr_img_mat(name, diff_path, nor_path=None, rough_path=None, roughness=0.75, metallic=0.0, clearcoat=0.0, nor_str=0.65, tint=None, emit_str=0.0):
    mat = bpy.data.materials.new(name=name)
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Metallic"].default_value = metallic
    if clearcoat > 0 and "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = clearcoat
        bsdf.inputs["Coat Roughness"].default_value = 0.08

    if diff_path and Path(diff_path).exists():
        img = bpy.data.images.load(str(diff_path))
        img.pack()
        tex = nt.nodes.new("ShaderNodeTexImage")
        tex.image = img
        if tint is not None:
            mix = nt.nodes.new("ShaderNodeMix")
            mix.data_type = "RGBA"
            mix.blend_type = "MULTIPLY"
            mix.inputs["Factor"].default_value = 0.88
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
        r_img.pack()
        r_tex = nt.nodes.new("ShaderNodeTexImage")
        r_tex.image = r_img
        nt.links.new(r_tex.outputs["Color"], bsdf.inputs["Roughness"])
    else:
        bsdf.inputs["Roughness"].default_value = roughness

    if nor_path and Path(nor_path).exists():
        n_img = bpy.data.images.load(str(nor_path))
        n_img.colorspace_settings.name = "Non-Color"
        n_img.pack()
        n_tex = nt.nodes.new("ShaderNodeTexImage")
        n_tex.image = n_img
        nmap = nt.nodes.new("ShaderNodeNormalMap")
        nmap.inputs["Strength"].default_value = nor_str
        nt.links.new(n_tex.outputs["Color"], nmap.inputs["Color"])
        nt.links.new(nmap.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


def make_tex_mat(name, w, h, px_fn, roughness=0.55, metallic=0.0, clearcoat=0.0, emit_str=0.0):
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
    if emit_str > 0:
        nt.links.new(tex.outputs["Color"], bsdf.inputs["Emission Color"])
        bsdf.inputs["Emission Strength"].default_value = emit_str
    return mat


def add_bevel(obj, width=0.012, segments=2):
    mod = obj.modifiers.new(name="Bevel", type="BEVEL")
    mod.width = width
    mod.segments = segments
    mod.limit_method = "ANGLE"


def smooth_shade(obj):
    if obj.type == "MESH":
        for p in obj.data.polygons:
            p.use_smooth = True


def box_project_world_uv(obj, scale=0.45):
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


def add_box(loc, scale, mat, bev=0.01, uv_scale=None):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    o = bpy.context.active_object
    o.scale = scale
    if bev and bev > 0:
        add_bevel(o, bev, 2)
    if uv_scale:
        box_project_world_uv(o, uv_scale)
    if mat:
        o.data.materials.append(mat)
    return o


def import_ph_centered(model_id: str, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), tint=None, center_xy=True, ground_z=True):
    """Import a Poly Haven glTF, optionally center its local XY & put minZ=0 cleanly, then apply transform."""
    gltf_path = PH_MODELS / model_id / f"{model_id}.gltf"
    if not gltf_path.exists():
        print(f"WARN missing glTF {gltf_path}")
        return []
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(gltf_path))
    imported = [o for o in bpy.data.objects if o not in before]
    bpy.context.view_layer.update()

    # Compute world-space bbox of imported mesh vertices
    pts = []
    for o in imported:
        if o.type == "MESH":
            for v in o.bound_box:
                pts.append(o.matrix_world @ Vector(v))
    if pts and (center_xy or ground_z):
        cx = (min(p.x for p in pts) + max(p.x for p in pts)) * 0.5 if center_xy else 0.0
        cy = (min(p.y for p in pts) + max(p.y for p in pts)) * 0.5 if center_xy else 0.0
        cz = min(p.z for p in pts) if ground_z else 0.0
        # Create an empty parent so child transforms stay intact
        pivot = bpy.data.objects.new(f"PH_{model_id}_wrap", None)
        bpy.context.collection.objects.link(pivot)
        for o in imported:
            if o.parent is None:
                o.location -= Vector((cx, cy, cz))
                o.parent = pivot
        pivot.location = Vector(loc)
        pivot.rotation_euler = rot
        pivot.scale = scale if isinstance(scale, (tuple, list)) else (scale, scale, scale)
    else:
        for o in imported:
            if o.parent is None:
                o.location = Vector(loc)
                o.rotation_euler = rot
                o.scale = scale if isinstance(scale, (tuple, list)) else (scale, scale, scale)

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


def bake_ao_and_export(stem: str, ao_res=1024, ao_dist=0.95, tex_size=1024, samples=32):
    scene = bpy.context.scene
    setup_cycles_metal(scene, samples=samples)
    meshes = [o for o in scene.objects if o.type == "MESH" and len(o.data.polygons) > 0]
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
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.015)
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
    ao_img.pack()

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

    # Restore primary UV0 before exporting!
    for o in meshes:
        o.data.uv_layers.active = o.data.uv_layers[0]

    raw_path = RAW_OUT / f"{stem}_raw.glb"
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
    print(f"V4_GLB_OK {stem:24s}: {raw_path.stat().st_size//1024}KB -> {final_path.stat().st_size//1024}KB", flush=True)


# ------------------------------------------------------------------
# Shared helpers
# ------------------------------------------------------------------
def shared_building_mats():
    m_brick = make_pbr_img_mat(
        "TaiwanRedBrick", PH_BRICK / "Diffuse.jpg", PH_BRICK / "nor_gl.jpg", PH_BRICK / "Rough.jpg", nor_str=0.72,
    )
    m_conc = make_pbr_img_mat(
        "TaiwanWashedConcrete",
        find_tex(V4_PH_TEX / "concrete", "Diffuse"),
        find_tex(V4_PH_TEX / "concrete", "nor_gl"),
        find_tex(V4_PH_TEX / "concrete", "Rough"),
        roughness=0.86, nor_str=0.58, tint=(0.48, 0.50, 0.54),
    )
    m_terrazzo = make_pbr_img_mat(
        "ArcadeTerrazzoFloor",
        find_tex(V4_PH_TEX / "terrazzo", "Diffuse"),
        find_tex(V4_PH_TEX / "terrazzo", "nor_gl"),
        find_tex(V4_PH_TEX / "terrazzo", "Rough"),
        roughness=0.38, clearcoat=0.45, nor_str=0.45, tint=(0.56, 0.58, 0.62),
    )
    m_tile_warm = make_pbr_img_mat(
        "ShopTileInterior",
        find_tex(V4_PH_TEX / "tile_wall", "Diffuse"),
        find_tex(V4_PH_TEX / "tile_wall", "nor_gl"),
        find_tex(V4_PH_TEX / "tile_wall", "Rough"),
        roughness=0.42, clearcoat=0.25, tint=(0.44, 0.46, 0.48), emit_str=0.06,
    )
    m_inner_floor = make_pbr_img_mat(
        "ShopInnerWetFloor",
        find_tex(V4_PH_TEX / "terrazzo", "Diffuse"),
        find_tex(V4_PH_TEX / "terrazzo", "nor_gl"),
        find_tex(V4_PH_TEX / "terrazzo", "Rough"),
        roughness=0.22, clearcoat=0.65, nor_str=0.40, tint=(0.24, 0.27, 0.30),
    )
    m_stainless = make_mat("FishTableStainless", (0.64, 0.68, 0.72), roughness=0.26, metallic=0.88, clearcoat=0.30)
    m_ice_tub = make_mat("BigIceTubBlue", (0.12, 0.34, 0.64), roughness=0.38, clearcoat=0.40)
    m_cool_tube = make_mat("CoolFluorescentTube", (0.86, 0.95, 1.0), roughness=0.08, emission=(0.75, 0.92, 1.0), emission_strength=3.6)
    m_stone = make_mat("GranitePlinth", (0.14, 0.16, 0.20), roughness=0.52, clearcoat=0.35)
    m_timber = make_mat("DarkArcadeTimber", (0.14, 0.10, 0.08), roughness=0.78)
    m_steel = make_mat("DarkSteelGrille", (0.16, 0.19, 0.22), roughness=0.38, metallic=0.82)
    m_glass = make_mat("DarkWindowGlass", (0.04, 0.08, 0.14), roughness=0.06, metallic=0.25, clearcoat=0.95, emission=(0.95, 0.75, 0.45), emission_strength=0.14)
    m_pvc = make_mat("PVCDrainPipe", (0.28, 0.34, 0.40), roughness=0.45, metallic=0.1)
    m_tin = make_mat("CorrugatedTinRoof", (0.14, 0.22, 0.20), roughness=0.48, metallic=0.65)
    m_bulb = make_mat("HalogenWarmBulb", (1.0, 0.90, 0.70), roughness=0.05, emission=(1.0, 0.72, 0.32), emission_strength=4.2)
    return locals()


def build_window_with_grille(cx, cy, cz, w, h, m_frame, m_glass, m_grille):
    """Taiwanese upper-floor shophouse window with extruded iron burglar grille (鐵窗)."""
    # Backing glass & dark sill
    add_box((cx - 0.02, cy, cz), (0.08, w, h), m_glass, bev=0.005)
    # Aluminum outer frame + center divider
    for dy in (-w * 0.5, 0, w * 0.5):
        add_box((cx - 0.05, cy + dy, cz), (0.06, 0.05, h + 0.04), m_frame, bev=0.005)
    for dz in (-h * 0.5, h * 0.5):
        add_box((cx - 0.05, cy, cz + dz), (0.08, w + 0.06, 0.06), m_frame, bev=0.005)
    # Projecting iron window cage (鐵窗花格)
    depth = 0.28
    for dz in (-h * 0.46, h * 0.46):
        add_box((cx - depth * 0.5, cy, cz + dz), (depth, w + 0.04, 0.024), m_grille, bev=0.003)
    for k in range(7):
        yy = cy - w * 0.44 + (k / 6) * (w * 0.88)
        add_box((cx - depth, yy, cz), (0.022, 0.022, h * 0.92), m_grille, bev=0.002)
    for r in range(4):
        zz = cz - h * 0.28 + (r / 3) * (h * 0.56)
        add_box((cx - depth, cy, zz), (0.022, w * 0.92, 0.022), m_grille, bev=0.002)


def make_eps_mats():
    """Shared realistic Taiwanese fish-market EPS styrofoam materials with grain, water-stained base,
    yellow packing tape, handwritten marker labels, crushed ice bed, and glossy silver fish."""
    m_foam = make_mat("EPSStryofoam", (0.76, 0.78, 0.80), roughness=0.80)
    m_rib = make_mat("EPSRib", (0.62, 0.65, 0.68), roughness=0.84)
    m_wet_base = make_mat("EPSWetBase", (0.36, 0.39, 0.42), roughness=0.55)
    m_tape = make_mat("YellowTape", (0.82, 0.60, 0.18), roughness=0.32, clearcoat=0.35)
    m_side_a = make_pbr_img_mat("EPSSideA", V4_TEX / "eps_box_side_a.png", roughness=0.76)
    m_side_b = make_pbr_img_mat("EPSSideB", V4_TEX / "eps_box_side_b.png", roughness=0.76)
    m_top = make_pbr_img_mat("EPSTopLid", V4_TEX / "eps_box_top.png", roughness=0.76)
    ice_tex = CARDS_DIR / "tex_fish_ice_top.jpg"
    if ice_tex.exists():
        m_ice = make_pbr_img_mat("RealFishIceBed", ice_tex, roughness=0.14, metallic=0.16, clearcoat=0.92, emit_str=0.05)
    else:
        m_ice = make_mat("CrushedIceFallback", (0.76, 0.86, 0.94), roughness=0.18, clearcoat=0.9)
    m_fish = make_mat("SilverMarketFish", (0.70, 0.78, 0.86), roughness=0.12, metallic=0.84, clearcoat=0.95)
    m_eye = make_mat("FishEye", (0.02, 0.02, 0.03), roughness=0.05)
    return {
        "m_foam": m_foam, "m_rib": m_rib, "m_wet_base": m_wet_base, "m_tape": m_tape,
        "m_side_a": m_side_a, "m_side_b": m_side_b, "m_top": m_top,
        "m_ice": m_ice, "m_fish": m_fish, "m_eye": m_eye,
    }


def make_styrofoam_box(
    loc, rot_z, m_foam, m_rib, m_tape=None, open_top=True, m_ice=None,
    m_side=None, m_top=None, m_wet_base=None, ajar_lid=False, m_fish=None, m_eye=None,
):
    x0, y0, z0 = loc
    objs = []
    # Damp water-stained bottom base rim
    objs.append(add_box((x0, y0, z0 + 0.03), (0.72, 0.48, 0.06), m_wet_base or m_foam, 0.008))
    parts = [
        ((0, -0.215, 0.175), (0.72, 0.05, 0.25), m_foam),
        ((0, 0.215, 0.175), (0.72, 0.05, 0.25), m_foam),
        ((-0.335, 0, 0.175), (0.05, 0.48, 0.25), m_foam),
        ((0.335, 0, 0.175), (0.05, 0.48, 0.25), m_foam),
        # Molded top & bottom structural bead ribs
        ((0, -0.228, 0.292), (0.76, 0.036, 0.040), m_rib),
        ((0, 0.228, 0.292), (0.76, 0.036, 0.040), m_rib),
        ((-0.356, 0, 0.292), (0.036, 0.50, 0.040), m_rib),
        ((0.356, 0, 0.292), (0.036, 0.50, 0.040), m_rib),
        ((0, -0.228, 0.042), (0.74, 0.028, 0.032), m_wet_base or m_rib),
        ((0, 0.228, 0.042), (0.74, 0.028, 0.032), m_wet_base or m_rib),
    ]
    if m_tape:
        # Crossed yellow packing tape straps hugging box walls
        parts.append(((0.18, -0.246, 0.175), (0.052, 0.006, 0.27), m_tape))
        parts.append(((-0.18, -0.246, 0.175), (0.052, 0.006, 0.27), m_tape))
        parts.append(((0.18, 0.246, 0.175), (0.052, 0.006, 0.27), m_tape))
        parts.append(((-0.18, 0.246, 0.175), (0.052, 0.006, 0.27), m_tape))
        parts.append(((-0.365, 0.0, 0.175), (0.006, 0.052, 0.27), m_tape))
        parts.append(((0.365, 0.0, 0.175), (0.006, 0.052, 0.27), m_tape))
    for off, sc, mt in parts:
        objs.append(add_box((x0 + off[0], y0 + off[1], z0 + off[2]), sc, mt, 0.005))

    # Handwritten Taiwanese marker + damp bottom side decals on all 4 faces
    if m_side:
        for (px, py, pz, sx, sy, rz) in [
            (0.0, -0.242, 0.165, 0.68, 0.24, 0.0),
            (0.0, 0.242, 0.165, 0.68, 0.24, math.pi),
            (-0.362, 0.0, 0.165, 0.44, 0.24, -math.pi / 2),
            (0.362, 0.0, 0.165, 0.44, 0.24, math.pi / 2),
        ]:
            bpy.ops.mesh.primitive_plane_add(size=1.0, location=(x0 + px, y0 + py, z0 + pz), rotation=(math.pi / 2, 0, rz))
            pl = bpy.context.active_object
            pl.scale = (sx, sy, 1.0)
            pl.data.materials.append(m_side)
            objs.append(pl)

    if not open_top:
        lid_dx, lid_dy, lid_rz = (0.08, 0.05, 0.18) if ajar_lid else (0.0, 0.0, 0.0)
        lid = add_box((x0 + lid_dx, y0 + lid_dy, z0 + 0.326), (0.76, 0.50, 0.044), m_rib, 0.008)
        if ajar_lid:
            lid.rotation_euler = (0.0, 0.0, lid_rz)
        objs.append(lid)
        if m_top:
            bpy.ops.mesh.primitive_plane_add(size=1.0, location=(x0 + lid_dx, y0 + lid_dy, z0 + 0.350), rotation=(0, 0, lid_rz))
            tpl = bpy.context.active_object
            tpl.scale = (0.72, 0.46, 1.0)
            tpl.data.materials.append(m_top)
            objs.append(tpl)
        if ajar_lid and m_ice:
            objs.append(add_box((x0, y0, z0 + 0.255), (0.64, 0.40, 0.045), m_ice, 0.004))
    else:
        if m_ice:
            objs.append(add_box((x0, y0, z0 + 0.255), (0.64, 0.40, 0.05), m_ice, 0.004))
        if m_fish:
            f1 = create_fish(f"BoxFishA_{int(x0*100)}_{int(z0*100)}", (x0 - 0.10, y0 - 0.05, z0 + 0.295), (1.42, 0.04, 0.25), 0.58, m_fish, m_eye or m_fish)
            f2 = create_fish(f"BoxFishB_{int(x0*100)}_{int(z0*100)}", (x0 + 0.12, y0 + 0.06, z0 + 0.300), (1.36, -0.05, -0.40), 0.52, m_fish, m_eye or m_fish)
            objs.extend([f1, f2])

    if abs(rot_z) > 1e-4:
        pivot = Vector((x0, y0, z0))
        rm = Matrix.Translation(pivot) @ Matrix.Rotation(rot_z, 4, "Z") @ Matrix.Translation(-pivot)
        for o in objs:
            o.matrix_world = rm @ o.matrix_world


def build_open_fish_shop_interior(M, variant="a"):
    """Deep open-front Taiwanese fish-house interior behind the 1F arcade (x = 2.7..4.75),
    replacing the flat beige wall with real depth: dark wet terrazzo, stainless worktable,
    stacked red/blue fish crates, big ice barrel, rolled shutter housing, and bare interior bulb."""
    # Extended wet interior floor & ceiling slab (x = 2.9..4.75)
    add_box((3.82, 0.0, 0.07), (1.90, 3.80, 0.14), M["m_inner_floor"], 0.008, 0.65)
    add_box((3.82, 0.0, 4.30), (1.90, 3.80, 0.12), M["m_timber"], 0.008)
    # Recessed back tile wall at x = 4.68 + dark side partition walls at y = +-1.86
    add_box((4.68, 0.0, 2.20), (0.16, 3.80, 4.16), M["m_tile_warm"], 0.01, 0.55)
    for sy in (-1.86, 1.86):
        add_box((3.78, sy, 2.20), (1.88, 0.12, 4.14), M["m_conc"], 0.008, 0.45)

    # Rolled-up shutter box & top few slats tucked cleanly above shop opening (z = 3.2..3.65)
    m_shutter = make_mat("InteriorShutterSlat", (0.16, 0.22, 0.22), roughness=0.46, metallic=0.68)
    add_box((2.72, 0.0, 3.60), (0.34, 3.56, 0.34), M["m_steel"], 0.012)
    for si in range(5):
        sz = 3.04 + si * 0.085
        bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=0.028, depth=3.44, location=(2.72, 0.0, sz))
        sl = bpy.context.active_object
        sl.rotation_euler = (math.pi / 2, 0, 0)
        sl.scale = (0.55, 1.0, 1.0)
        smooth_shade(sl)
        sl.data.materials.append(m_shutter)

    # Stainless steel fish prep worktable (x = 3.65, y = -0.35 if a else +0.30)
    ty = -0.32 if variant == "a" else 0.32
    add_box((3.72, ty, 0.86), (0.84, 1.65, 0.05), M["m_stainless"], 0.008)
    add_box((3.72, ty, 0.26), (0.76, 1.54, 0.03), M["m_stainless"], 0.005)
    for lx in (-0.36, 0.36):
        for ly in (-0.74, 0.74):
            add_box((3.72 + lx, ty + ly, 0.48), (0.045, 0.045, 0.72), M["m_steel"], 0.004)
    # Ice tray on stainless table
    add_box((3.68, ty - 0.12, 0.91), (0.56, 0.88, 0.06), M["m_steel"], 0.006)
    add_box((3.68, ty - 0.12, 0.945), (0.50, 0.80, 0.025), M["m_cool_tube"], 0.003)

    # Big round blue ice tub + stacked red/blue plastic fish baskets inside shop
    tub_y = 1.08 if variant == "a" else -1.08
    bpy.ops.mesh.primitive_cylinder_add(vertices=18, radius=0.34, depth=0.68, location=(3.55, tub_y, 0.48))
    tub = bpy.context.active_object; smooth_shade(tub); tub.data.materials.append(M["m_ice_tub"])
    import_ph_centered("plastic_crate_01", loc=(3.28, -1.25 if variant == "a" else 1.25, 0.14), rot=(0, 0, 0.12), scale=1.16, tint=(0.82, 0.16, 0.14))
    import_ph_centered("plastic_crate_02", loc=(3.30, -1.24 if variant == "a" else 1.24, 0.45), rot=(0, 0, -0.08), scale=1.14, tint=(0.14, 0.38, 0.78))
    import_ph_centered("plastic_crate_02", loc=(4.15, tub_y - 0.10, 0.14), rot=(0, 0, 0.25), scale=1.15, tint=(0.14, 0.42, 0.78))

    # Interior hanging bare bulb (warm 2700K for shop A, cool fluorescent strip for shop B)
    if variant == "a":
        bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=0.008, depth=0.95, location=(3.65, 0.0, 3.72))
        bpy.context.active_object.data.materials.append(M["m_steel"])
        bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=0.065, location=(3.65, 0.0, 3.22))
        smooth_shade(bpy.context.active_object); bpy.context.active_object.data.materials.append(M["m_bulb"])
    else:
        add_box((3.68, 0.0, 3.92), (0.14, 1.35, 0.05), M["m_steel"], 0.003)
        add_box((3.68, 0.0, 3.88), (0.06, 1.24, 0.03), M["m_cool_tube"], 0.002)


def create_fish(name, loc, rot_xyz, scale_f, mat_body, mat_eye):
    bm = bmesh.new()
    stations = [
        (0.34, 0.008, 0.014, 0.00), (0.28, 0.036, 0.056, 0.004), (0.18, 0.060, 0.095, 0.008),
        (0.05, 0.068, 0.108, 0.008), (-0.08, 0.055, 0.088, 0.005), (-0.20, 0.032, 0.052, 0.002),
        (-0.30, 0.016, 0.026, 0.00), (-0.38, 0.008, 0.062, 0.00), (-0.44, 0.004, 0.095, 0.00),
    ]
    n_seg = 14
    rings = []
    for si, (x, ry, rz, zoff) in enumerate(stations):
        bend_y = math.sin((x + 0.2) * 3.8) * 0.022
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
    bm.to_mesh(me); bm.free()
    me.uv_layers.new(name="UVMap")
    for p in me.polygons:
        p.use_smooth = True
    obj = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat_body)
    obj.location = loc
    obj.rotation_euler = rot_xyz
    obj.scale = (scale_f, scale_f, scale_f)
    return obj


# ------------------------------------------------------------------
# 1. hero_shophouse_3f_a.glb (3.8m W x 10.4m H x 4.75m D arcade shophouse A — open shop depth, modular signs mounted in JS)
# ------------------------------------------------------------------
def build_shophouse_3f_a():
    reset_scene()
    M = shared_building_mats()

    # 1F Arcade Terrazzo Floor Slab (x = -0.20..+2.95, width Y = 3.80m, height z = 0..0.14)
    add_box((1.38, 0.0, 0.07), (3.16, 3.80, 0.14), M["m_terrazzo"], 0.01, 0.65)

    # 1F Granite plinth + 2K red brick column (centered at x = 0.0, y = -1.66)
    add_box((0.0, -1.66, 0.28), (0.60, 0.60, 0.28), M["m_stone"], 0.02)
    add_box((0.0, -1.66, 0.56), (0.54, 0.54, 0.28), M["m_stone"], 0.018)
    add_box((0.0, -1.66, 2.12), (0.48, 0.48, 2.86), M["m_brick"], 0.014, 0.52)
    add_box((0.0, -1.66, 3.60), (0.58, 0.58, 0.14), M["m_stone"], 0.016)

    # Brick Arch Voussoirs spanning cleanly from -1.42 inner pier face to +1.90 bay boundary!
    arch_segs, arch_r = 13, 1.66
    for i in range(arch_segs):
        ang = math.pi - (i + 0.5) * (math.pi / arch_segs)
        vy, vz = 0.24 + math.cos(ang) * arch_r, 2.85 + math.sin(ang) * 1.15
        is_key = (i == arch_segs // 2)
        b = add_box((0.0, vy, vz), (0.50 if is_key else 0.46, 0.36, 0.42 if is_key else 0.34), M["m_stone"] if is_key else M["m_brick"], 0.01, 0.52)
        b.rotation_euler = (-(ang - math.pi / 2), 0, 0)

    # Spandrel frieze + timber ceiling + rafters
    add_box((0.0, 0.0, 4.18), (0.48, 3.80, 0.44), M["m_brick"], 0.01, 0.52)
    add_box((1.45, 0.0, 4.34), (3.00, 3.80, 0.12), M["m_timber"], 0.008)
    for ry in (-1.42, -0.48, 0.48, 1.42):
        add_box((1.45, ry, 4.18), (2.82, 0.14, 0.18), M["m_timber"], 0.008)

    # Deep Open 1F Fish-House Interior (stainless table, crates, ice tub, warm bare bulb)
    build_open_fish_shop_interior(M, variant="a")

    # Column Power Box + Conduit + Hanging Caged Halogen Light
    import_ph_centered("power_box_01", loc=(-0.28, -1.66, 1.35), rot=(0, 0, -math.pi / 2), scale=0.68)
    bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=0.016, depth=2.10, location=(-0.27, -1.58, 2.55))
    bpy.context.active_object.data.materials.append(M["m_steel"])
    import_ph_centered("caged_hanging_light", loc=(1.35, 0.0, 3.25), rot=(0, 0, math.pi / 2), scale=1.05)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=0.075, location=(1.35, 0.0, 3.30))
    smooth_shade(bpy.context.active_object); bpy.context.active_object.data.materials.append(M["m_bulb"])

    # Sloped corrugated metal rain awning (signboards mounted uniquely per bay in JS!)
    awn = add_box((-0.44, 0.0, 3.45), (0.85, 3.65, 0.05), M["m_tin"], 0.006)
    awn.rotation_euler = (0, -0.34, 0)

    # 2F & 3F Taiwanese Facade Massing (x = 0.06..3.00, y = -1.90..+1.90, z = 4.40..9.60)
    add_box((1.52, 0.0, 7.00), (2.92, 3.80, 5.20), M["m_conc"], 0.015, 0.40)
    for cz in (5.65, 8.20):
        build_window_with_grille(0.06, -0.78, cz, 1.25, 1.35, M["m_steel"], M["m_glass"], M["m_steel"])
        build_window_with_grille(0.06, 0.82, cz, 1.25, 1.35, M["m_steel"], M["m_glass"], M["m_steel"])
        add_box((-0.08, 0.0, cz + 0.85), (0.34, 3.74, 0.12), M["m_stone"], 0.01)

    # Exterior Aircon Units + PVC Drain Pipes on facade + vertical bracket rails
    import_ph_centered("exterior_aircon_unit", loc=(-0.18, 0.04, 4.82), rot=(0, 0, -math.pi / 2), scale=0.62)
    import_ph_centered("exterior_aircon_unit", loc=(-0.18, -0.02, 7.36), rot=(0, 0, -math.pi / 2), scale=0.58)
    bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=0.025, depth=5.8, location=(0.04, 1.78, 4.65))
    bpy.context.active_object.data.materials.append(M["m_pvc"])
    add_box((-0.24, -1.42, 7.95), (0.55, 0.06, 0.06), M["m_steel"], 0.005)
    add_box((-0.24, -1.42, 5.95), (0.55, 0.06, 0.06), M["m_steel"], 0.005)

    # 4F Taiwanese Corrugated Tin Penthouse Roof (鐵皮屋簷) z = 9.60..10.40 (keeps exact height 10.39m)
    add_box((1.55, 0.0, 9.95), (3.15, 3.82, 0.72), M["m_tin"], 0.012)
    rf = add_box((1.45, 0.0, 10.35), (3.40, 3.86, 0.08), M["m_tin"], 0.008)
    rf.rotation_euler = (0, -0.08, 0)

    bake_ao_and_export("hero_shophouse_3f_a", ao_res=1024, ao_dist=1.15, tex_size=1024, samples=24)


# ------------------------------------------------------------------
# 2. hero_shophouse_3f_b.glb (3.8m W x 10.0m H x 4.75m D shophouse B — NO duplicate road sign!)
# ------------------------------------------------------------------
def build_shophouse_3f_b():
    reset_scene()
    M = shared_building_mats()
    m_facade_b = make_pbr_img_mat(
        "TaiwanTileFacadeB",
        find_tex(V4_PH_TEX / "concrete", "Diffuse"),
        find_tex(V4_PH_TEX / "concrete", "nor_gl"),
        find_tex(V4_PH_TEX / "concrete", "Rough"),
        roughness=0.82, nor_str=0.55, tint=(0.56, 0.51, 0.44),
    )
    m_awning_stripe = make_tex_mat("StripedAwning", 256, 64, lambda u, v, x, y: (
        (0.62, 0.16, 0.14) if ((x // 32) % 3 == 0) else ((0.12, 0.24, 0.52) if ((x // 32) % 3 == 1) else (0.76, 0.74, 0.70))
    ), roughness=0.82)

    # 1F Terrazzo slab + tiled pier
    add_box((1.38, 0.0, 0.07), (3.16, 3.80, 0.14), M["m_terrazzo"], 0.01, 0.65)
    add_box((0.0, -1.66, 0.30), (0.60, 0.60, 0.32), M["m_stone"], 0.02)
    add_box((0.0, -1.66, 2.02), (0.48, 0.48, 3.12), M["m_brick"], 0.014, 0.52)
    add_box((0.0, 0.0, 3.92), (0.48, 3.80, 0.68), m_facade_b, 0.012, 0.42)
    add_box((1.45, 0.0, 4.28), (3.00, 3.80, 0.12), M["m_timber"], 0.008)

    # Deep Open 1F Fish-House Interior (variant B: cool fluorescent + mirrored stainless worktable & tubs)
    build_open_fish_shop_interior(M, variant="b")
    import_ph_centered("utility_box_01", loc=(-0.27, -1.66, 1.25), rot=(0, 0, -math.pi / 2), scale=0.82)
    import_ph_centered("mounted_fluorescent_lights", loc=(1.35, 0.0, 4.18), rot=(0, 0, math.pi / 2), scale=1.15)
    add_box((1.35, 0.0, 4.15), (0.14, 1.05, 0.04), M["m_cool_tube"], 0.002)

    # Striped Taiwanese fabric rain awning (NO duplicate road sign or fixed shop sign here!)
    awn = add_box((-0.52, 0.0, 3.30), (0.98, 3.68, 0.05), m_awning_stripe, 0.006, 0.5)
    awn.rotation_euler = (0, -0.38, 0)

    # 2F & 3F Old Concrete Facade + Grilles + Aircon + Bracket rails + Flat Parapet (keeps exact height 9.98m)
    add_box((1.52, 0.0, 6.85), (2.92, 3.80, 5.00), m_facade_b, 0.015, 0.40)
    for cz in (5.55, 7.95):
        build_window_with_grille(0.06, -0.78, cz, 1.25, 1.32, M["m_steel"], M["m_glass"], M["m_steel"])
        build_window_with_grille(0.06, 0.82, cz, 1.25, 1.32, M["m_steel"], M["m_glass"], M["m_steel"])
        add_box((-0.08, 0.0, cz + 0.82), (0.32, 3.74, 0.12), M["m_stone"], 0.01)

    import_ph_centered("exterior_aircon_unit", loc=(-0.18, 0.05, 4.74), rot=(0, 0, -math.pi / 2), scale=0.62)
    add_box((-0.24, 1.32, 7.80), (0.55, 0.06, 0.06), M["m_steel"], 0.005)
    add_box((-0.24, 1.32, 5.90), (0.55, 0.06, 0.06), M["m_steel"], 0.005)

    # Rooftop parapet rim
    add_box((0.12, 0.0, 9.65), (0.24, 3.80, 0.65), m_facade_b, 0.01, 0.42)
    add_box((1.55, 0.0, 9.42), (2.92, 3.80, 0.18), M["m_stone"], 0.01)

    bake_ao_and_export("hero_shophouse_3f_b", ao_res=1024, ao_dist=1.15, tex_size=1024, samples=24)


# ------------------------------------------------------------------
# 3. hero_shutter_door.glb (Corrugated roller shutter facing -X, centered at Y=0, Z=0..2.75)
# ------------------------------------------------------------------
def build_shutter_door():
    reset_scene()
    m_track = make_mat("ShutterGuideSteel", (0.20, 0.23, 0.27), roughness=0.45, metallic=0.78)
    m_slat = make_mat("ShutterSlatsGrey", (0.42, 0.47, 0.52), roughness=0.44, metallic=0.62)
    # Import Poly Haven rollershutter_door centered, rotated to face -X (width along Y = 3.4m, height Z = 2.75m)
    import_ph_centered("rollershutter_door", loc=(0, 0, 0), rot=(0, 0, math.pi / 2), scale=(1.10, 0.85, 1.14))
    # Side channel rails
    for ry in (-1.70, 1.70):
        add_box((0.0, ry, 1.38), (0.12, 0.08, 2.76), m_track, 0.006)
    # Handle pull bar near bottom
    add_box((-0.06, 0.0, 0.18), (0.04, 0.52, 0.04), m_slat, 0.004)
    bake_ao_and_export("hero_shutter_door", ao_res=512, ao_dist=0.6, tex_size=512, samples=20)


# ------------------------------------------------------------------
# 4. hero_taiwan_truck.glb (Taiwanese Blue 3.5T Flatbed Truck 發財車, +Y forward, 4.65m L)
# ------------------------------------------------------------------
def build_taiwan_truck():
    reset_scene()
    m_blue = make_mat("TaiwanTruckBlue", (0.045, 0.18, 0.48), roughness=0.22, metallic=0.35, clearcoat=0.88)
    m_chassis = make_mat("ChassisDarkSteel", (0.08, 0.09, 0.11), roughness=0.60, metallic=0.65)
    m_rubber = make_mat("TireRubber", (0.04, 0.045, 0.05), roughness=0.86, metallic=0.05)
    m_rim = make_mat("WheelRim", (0.62, 0.65, 0.68), roughness=0.28, metallic=0.88)
    m_windshield = make_mat("CabGlass", (0.03, 0.06, 0.11), roughness=0.05, metallic=0.25, clearcoat=1.0)
    m_headlight = make_mat("HeadlightEmit", (1.0, 0.94, 0.78), roughness=0.05, emission=(1.0, 0.88, 0.62), emission_strength=5.5)
    m_amber = make_mat("HazardAmberEmit", (1.0, 0.56, 0.08), roughness=0.08, emission=(1.0, 0.52, 0.04), emission_strength=4.8)
    m_taillight = make_mat("TaillightEmit", (0.95, 0.10, 0.08), roughness=0.10, emission=(0.95, 0.08, 0.05), emission_strength=3.6)
    m_plate = make_pbr_img_mat("TaiwanTruckPlate", V4_TEX / "sign_plate.png", roughness=0.40, emit_str=0.12)
    E = make_eps_mats()
    m_tarp = make_mat("TruckTarpBlue", (0.06, 0.14, 0.28), roughness=0.84)

    # Chassis ladder frame (z = 0.42..0.54, Y = -2.20..+2.25)
    for lx in (-0.42, 0.42):
        add_box((lx, 0.02, 0.48), (0.12, 4.35, 0.14), m_chassis, 0.008)
    add_box((0.0, 2.22, 0.44), (1.76, 0.14, 0.24), m_chassis, 0.015)  # Front bumper
    add_box((0.0, -2.22, 0.44), (1.76, 0.12, 0.18), m_chassis, 0.012) # Rear bumper

    # 4 Wheels (radius 0.34m -> axle z = 0.34 so bottom rests at Z = 0!)
    for wx, wy in [(-0.78, 1.42), (0.78, 1.42), (-0.78, -1.28), (0.78, -1.28)]:
        bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=0.34, depth=0.22, location=(wx, wy, 0.34), rotation=(0, math.pi / 2, 0))
        tire = bpy.context.active_object; add_bevel(tire, 0.02, 2); smooth_shade(tire); tire.data.materials.append(m_rubber)
        bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.19, depth=0.23, location=(wx, wy, 0.34), rotation=(0, math.pi / 2, 0))
        rim = bpy.context.active_object; smooth_shade(rim); rim.data.materials.append(m_rim)

    # Forward Cab (Y = +0.85..+2.18, Z = 0.56..2.12, forward = +Y)
    add_box((0.0, 1.56, 1.02), (1.74, 1.24, 0.88), m_blue, 0.035)   # Lower cab body
    cab_top = add_box((0.0, 1.42, 1.74), (1.68, 1.02, 0.68), m_blue, 0.032)  # Upper cabin
    # Sloped windshield frame front face
    ws = add_box((0.0, 1.93, 1.66), (1.46, 0.08, 0.58), m_windshield, 0.008)
    ws.rotation_euler = (-0.22, 0, 0)
    # Door side glass + handles + mirrors
    for sx in (-1, 1):
        add_box((sx * 0.85, 1.38, 1.68), (0.04, 0.72, 0.50), m_windshield, 0.005)
        add_box((sx * 0.89, 1.22, 1.16), (0.03, 0.14, 0.04), m_chassis, 0.003)
        add_box((sx * 0.96, 1.98, 1.54), (0.04, 0.16, 0.24), m_chassis, 0.008)
        add_box((sx * 0.88, 1.98, 1.50), (0.16, 0.03, 0.03), m_chassis, 0.003)
        # Headlights & amber corner blinkers
        add_box((sx * 0.64, 2.20, 0.82), (0.28, 0.04, 0.16), m_headlight, 0.005)
        add_box((sx * 0.82, 2.18, 0.82), (0.10, 0.05, 0.16), m_amber, 0.005)
        # Rear taillights & hazard lights
        add_box((sx * 0.68, -2.23, 0.58), (0.26, 0.04, 0.12), m_taillight, 0.004)
        add_box((sx * 0.84, -2.23, 0.58), (0.10, 0.04, 0.12), m_amber, 0.004)
    # Front grill + KE-0215 license plates
    add_box((0.0, 2.20, 0.86), (0.94, 0.03, 0.22), m_chassis, 0.005)
    bpy.ops.mesh.primitive_plane_add(size=1.0, location=(0.0, 2.30, 0.44), rotation=(math.pi / 2, 0, math.pi))
    pf = bpy.context.active_object; pf.scale = (0.38, 0.17, 1.0); pf.data.materials.append(m_plate)
    bpy.ops.mesh.primitive_plane_add(size=1.0, location=(0.0, -2.29, 0.44), rotation=(math.pi / 2, 0, 0))
    pb = bpy.context.active_object; pb.scale = (0.38, 0.17, 1.0); pb.data.materials.append(m_plate)

    # Rear Blue Cargo Bed (Y = -2.18..+0.78, Z = 0.64..1.18)
    add_box((0.0, -0.70, 0.62), (1.82, 2.94, 0.10), m_chassis, 0.01)
    add_box((-0.88, -0.70, 0.90), (0.06, 2.94, 0.48), m_blue, 0.008)
    add_box((0.88, -0.70, 0.90), (0.06, 2.94, 0.48), m_blue, 0.008)
    add_box((0.0, -2.14, 0.90), (1.82, 0.06, 0.48), m_blue, 0.008)
    # Steel headboard safety rack behind cab
    for sx in (-0.80, -0.40, 0.0, 0.40, 0.80):
        add_box((sx, 0.72, 1.44), (0.04, 0.04, 1.48), m_chassis, 0.003)
    add_box((0.0, 0.72, 2.12), (1.72, 0.05, 0.05), m_chassis, 0.004)

    # Cargo stacked cleanly on flatbed (z = 0.68..): 6 handwritten EPS fish boxes + blue/red fish crates + rolled tarp
    for xi, bx in enumerate((-0.40, 0.40)):
        for yi, by in enumerate((-1.45, -0.75, -0.05)):
            ms = E["m_side_a"] if (xi + yi) % 2 == 0 else E["m_side_b"]
            make_styrofoam_box(
                (bx, by, 0.68), 0.02 if bx > 0 else -0.02,
                E["m_foam"], E["m_rib"], m_tape=E["m_tape"], open_top=False,
                m_side=ms, m_top=E["m_top"], m_wet_base=E["m_wet_base"],
            )
    make_styrofoam_box(
        (-0.38, -0.75, 1.04), 0.04, E["m_foam"], E["m_rib"], m_tape=E["m_tape"], open_top=False,
        m_side=E["m_side_b"], m_top=E["m_top"], m_wet_base=E["m_wet_base"], ajar_lid=True, m_ice=E["m_ice"],
    )
    make_styrofoam_box(
        (0.40, -1.42, 1.04), -0.05, E["m_foam"], E["m_rib"], m_tape=E["m_tape"], open_top=True,
        m_side=E["m_side_a"], m_wet_base=E["m_wet_base"], m_ice=E["m_ice"], m_fish=E["m_fish"], m_eye=E["m_eye"],
    )
    import_ph_centered("plastic_crate_02", loc=(0.38, -0.10, 1.04), rot=(0, 0, 0.12), scale=1.18, tint=(0.14, 0.38, 0.78))
    import_ph_centered("plastic_crate_01", loc=(-0.40, -1.46, 1.04), rot=(0, 0, -0.18), scale=1.18, tint=(0.82, 0.16, 0.14))
    bpy.ops.mesh.primitive_cylinder_add(vertices=14, radius=0.14, depth=1.55, location=(0.0, 0.56, 0.82), rotation=(0, math.pi / 2, 0))
    tp = bpy.context.active_object; smooth_shade(tp); tp.data.materials.append(m_tarp)

    bake_ao_and_export("hero_taiwan_truck", ao_res=1024, ao_dist=0.9, tex_size=1024, samples=28)


# ------------------------------------------------------------------
# 5. hero_reefer_truck.glb (White Refrigerated Fish Cargo Truck, +Y forward, 5.4m L)
# ------------------------------------------------------------------
def build_reefer_truck():
    reset_scene()
    m_white = make_mat("ReeferWhiteCab", (0.86, 0.88, 0.91), roughness=0.25, metallic=0.12, clearcoat=0.82)
    m_alum = make_mat("ReeferAlumBox", (0.78, 0.81, 0.85), roughness=0.34, metallic=0.45, clearcoat=0.35)
    m_chassis = make_mat("ChassisDarkSteel", (0.08, 0.09, 0.11), roughness=0.60, metallic=0.65)
    m_rubber = make_mat("TireRubber", (0.04, 0.045, 0.05), roughness=0.86, metallic=0.05)
    m_rim = make_mat("WheelRim", (0.64, 0.67, 0.70), roughness=0.25, metallic=0.90)
    m_glass = make_mat("CabGlass", (0.03, 0.06, 0.11), roughness=0.05, metallic=0.25, clearcoat=1.0)
    m_head = make_mat("HeadlightEmit", (1.0, 0.94, 0.78), roughness=0.05, emission=(1.0, 0.88, 0.62), emission_strength=5.2)
    m_amber = make_mat("ClearanceAmber", (1.0, 0.58, 0.08), roughness=0.08, emission=(1.0, 0.52, 0.05), emission_strength=4.5)
    m_tail = make_mat("TaillightEmit", (0.95, 0.10, 0.08), roughness=0.10, emission=(0.95, 0.08, 0.05), emission_strength=3.6)
    m_livery = make_pbr_img_mat("ReeferSideLivery", V4_TEX / "sign_reefer_side.png", roughness=0.32)
    E = make_eps_mats()
    m_ice_glow = make_mat("ReeferIceInterior", (0.55, 0.84, 0.96), roughness=0.20, emission=(0.35, 0.75, 0.95), emission_strength=0.65)

    for lx in (-0.46, 0.46):
        add_box((lx, 0.0, 0.52), (0.14, 5.15, 0.16), m_chassis, 0.01)
    add_box((0.0, 2.58, 0.48), (1.96, 0.16, 0.26), m_chassis, 0.015)

    for wx, wy in [(-0.88, 1.72), (0.88, 1.72), (-0.88, -1.48), (0.88, -1.48)]:
        bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=0.40, depth=0.25, location=(wx, wy, 0.40), rotation=(0, math.pi / 2, 0))
        t = bpy.context.active_object; add_bevel(t, 0.02, 2); smooth_shade(t); t.data.materials.append(m_rubber)
        bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.22, depth=0.26, location=(wx, wy, 0.40), rotation=(0, math.pi / 2, 0))
        r = bpy.context.active_object; smooth_shade(r); r.data.materials.append(m_rim)

    # Cab
    add_box((0.0, 1.85, 1.18), (1.92, 1.38, 1.02), m_white, 0.04)
    add_box((0.0, 1.72, 2.02), (1.86, 1.14, 0.76), m_white, 0.035)
    ws = add_box((0.0, 2.28, 1.94), (1.62, 0.08, 0.64), m_glass, 0.008)
    ws.rotation_euler = (-0.18, 0, 0)
    add_box((0.0, 2.55, 1.02), (1.15, 0.04, 0.28), m_chassis, 0.005)
    for sx in (-1, 1):
        add_box((sx * 0.94, 1.70, 1.94), (0.04, 0.76, 0.56), m_glass, 0.005)
        add_box((sx * 1.06, 2.24, 1.80), (0.05, 0.16, 0.30), m_chassis, 0.008)
        add_box((sx * 0.72, 2.55, 0.88), (0.30, 0.04, 0.16), m_head, 0.005)
        add_box((sx * 0.84, -2.62, 0.62), (0.28, 0.05, 0.14), m_tail, 0.004)
        add_box((sx * 0.88, -2.58, 2.74), (0.10, 0.06, 0.08), m_amber, 0.004)
        add_box((sx * 0.88, 1.15, 2.78), (0.10, 0.08, 0.08), m_amber, 0.004)

    # Large Refrigerated Insulated Box (Y = -2.55..+0.96, Z = 0.72..2.82)
    add_box((0.0, -0.80, 1.78), (2.04, 3.52, 2.08), m_alum, 0.025)
    # Side liveries
    for sx, rz in [(-1.025, -math.pi / 2), (1.025, math.pi / 2)]:
        bpy.ops.mesh.primitive_plane_add(size=1.0, location=(sx, -0.80, 1.78), rotation=(math.pi / 2, 0, rz))
        lp = bpy.context.active_object; lp.scale = (3.20, 1.25, 1.0); lp.data.materials.append(m_livery)
    # Front roof chiller unit
    add_box((0.0, 1.08, 2.56), (1.28, 0.42, 0.52), m_white, 0.02)
    add_box((0.0, 1.30, 2.56), (0.96, 0.04, 0.36), m_chassis, 0.005)
    # Rear doors + ajar right door & icy cargo box on tail edge
    add_box((-0.50, -2.57, 1.78), (0.98, 0.06, 1.98), m_white, 0.01)
    d_open = add_box((0.98, -2.78, 1.78), (0.94, 0.06, 1.98), m_white, 0.01)
    d_open.rotation_euler = (0, 0, -1.05)
    add_box((0.46, -2.42, 1.50), (0.86, 0.30, 1.20), m_ice_glow, 0.005)
    make_styrofoam_box(
        (0.42, -2.18, 0.76), 0.14, E["m_foam"], E["m_rib"], m_tape=E["m_tape"], open_top=False,
        m_side=E["m_side_a"], m_top=E["m_top"], m_wet_base=E["m_wet_base"], ajar_lid=True, m_ice=E["m_ice"],
    )

    bake_ao_and_export("hero_reefer_truck", ao_res=1024, ao_dist=0.95, tex_size=1024, samples=26)


# ------------------------------------------------------------------
# 6. hero_hanging_scale.glb (1.15m tall Taiwanese Fish Hanging Scale)
# ------------------------------------------------------------------
def build_hanging_scale():
    reset_scene()
    m_brass = make_mat("AntiqueBrass", (0.78, 0.58, 0.24), roughness=0.28, metallic=0.88)
    m_iron = make_mat("ForgedIron", (0.14, 0.16, 0.18), roughness=0.45, metallic=0.82)
    m_tin = make_mat("WeighPanSteel", (0.68, 0.72, 0.76), roughness=0.26, metallic=0.86, clearcoat=0.35)
    m_fish = make_mat("SilverMackerel", (0.72, 0.78, 0.86), roughness=0.12, metallic=0.84, clearcoat=0.92)
    m_eye = make_mat("Eye", (0.02, 0.02, 0.03), roughness=0.05)

    def dial_px(u, v, x, y):
        dx, dy = u - 0.5, v - 0.5
        r = math.hypot(dx, dy)
        ang = math.atan2(dy, dx)
        if 0.38 < r < 0.46 and abs(math.sin(ang * 12)) > 0.92:
            return (0.12, 0.12, 0.14)
        # Red needle pointing around 7.5斤
        if r < 0.38 and abs(ang - 0.75) < 0.06:
            return (0.82, 0.14, 0.12)
        if r < 0.06:
            return (0.20, 0.16, 0.12)
        return (0.94, 0.91, 0.84)

    m_dial = make_tex_mat("ScaleDial", 256, 256, dial_px, roughness=0.32)

    # Pan sits low around z = 0.12..0.24, hook goes up to z = 1.15
    bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=0.24, depth=0.06, location=(0, 0, 0.14))
    pan = bpy.context.active_object; add_bevel(pan, 0.015, 2); smooth_shade(pan); pan.data.materials.append(m_tin)
    create_fish("ScaleFishA", (-0.04, 0.02, 0.21), (1.45, 0.0, 0.35), 0.52, m_fish, m_eye)
    create_fish("ScaleFishB", (0.05, -0.03, 0.22), (1.35, 0.0, -0.45), 0.46, m_fish, m_eye)

    # 3 Yoke wires up to bottom hook (z = 0.50)
    for k in range(3):
        ang = k * (math.tau / 3)
        px, py = math.cos(ang) * 0.21, math.sin(ang) * 0.21
        mid = Vector((px * 0.5, py * 0.5, 0.33))
        vec = Vector((-px, -py, 0.36))
        bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=0.008, depth=vec.length, location=mid)
        c = bpy.context.active_object
        c.rotation_euler = vec.to_track_quat("Z", "Y").to_euler()
        c.data.materials.append(m_iron)

    # Spring cylinder & round brass clock dial (z = 0.55..0.95)
    bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.022, depth=0.16, location=(0, 0, 0.56))
    bpy.context.active_object.data.materials.append(m_iron)
    bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=0.145, depth=0.075, location=(0, 0, 0.78), rotation=(math.pi / 2, 0, 0))
    housing = bpy.context.active_object; add_bevel(housing, 0.01, 2); smooth_shade(housing); housing.data.materials.append(m_brass)
    bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=0.125, depth=0.082, location=(0, 0, 0.78), rotation=(math.pi / 2, 0, 0))
    face = bpy.context.active_object; smooth_shade(face); face.data.materials.append(m_dial)

    # Top suspension bar & S-hook up to z = 1.15
    bpy.ops.mesh.primitive_cylinder_add(vertices=10, radius=0.012, depth=0.22, location=(0, 0, 1.04))
    bpy.context.active_object.data.materials.append(m_iron)
    add_box((0, 0, 1.14), (0.04, 0.04, 0.04), m_iron, 0.008)

    bake_ao_and_export("hero_hanging_scale", ao_res=512, ao_dist=0.45, tex_size=512, samples=24)


# ------------------------------------------------------------------
# 7. hero_dawn_wash_set.glb (05:30 AM Washdown & Hot-Soup Breakfast Set)
# ------------------------------------------------------------------
def build_dawn_wash_set():
    reset_scene()
    m_brick = make_pbr_img_mat("TaiwanRedBrick", PH_BRICK / "Diffuse.jpg", PH_BRICK / "nor_gl.jpg", PH_BRICK / "Rough.jpg", nor_str=0.65)
    m_rubber = make_mat("GreenWashHose", (0.12, 0.42, 0.24), roughness=0.45, clearcoat=0.35)
    m_ceramic = make_mat("PorcelainBowl", (0.92, 0.90, 0.85), roughness=0.18, clearcoat=0.75)
    m_soup = make_mat("WarmFishSoup", (0.86, 0.56, 0.22), roughness=0.15, emission=(0.86, 0.48, 0.14), emission_strength=0.30)

    # Brick mounting post + wall-mounted garden hose reel + rubber hose snaking on asphalt
    add_box((-0.95, 0.38, 0.65), (0.28, 0.28, 1.30), m_brick, 0.012, 0.52)
    import_ph_centered("garden_hose_wall_mounted_01", loc=(-0.95, 0.22, 0.95), rot=(0, 0, 0), scale=1.15)
    # Coiled hose lying along the wet ground
    pts = [(-0.92, 0.18, 0.82), (-0.90, 0.08, 0.12), (-0.55, -0.25, 0.022), (-0.10, -0.45, 0.022), (0.35, -0.18, 0.022)]
    curve_data = bpy.data.curves.new("HosePath", type="CURVE")
    curve_data.dimensions = "3D"
    curve_data.bevel_depth = 0.018
    spline = curve_data.splines.new("POLY")
    spline.points.add(len(pts) - 1)
    for i, p in enumerate(pts):
        spline.points[i].co = (*p, 1.0)
    hose_obj = bpy.data.objects.new("WashHose", curve_data)
    bpy.context.collection.objects.link(hose_obj)
    hose_obj.data.materials.append(m_rubber)

    import_ph_centered("plastic_broom", loc=(-0.72, 0.46, 0.0), rot=(0.16, 0.08, -0.4), scale=1.05)
    import_ph_centered("WetFloorSign_01", loc=(-0.38, -0.52, 0.0), rot=(0, 0, 0.32), scale=1.05)
    import_ph_centered("wooden_bucket_01", loc=(-0.55, 0.06, 0.0), rot=(0, 0, 0.4), scale=1.02)

    # Dawn hot-soup breakfast table & two low stools
    import_ph_centered("chinese_tea_table", loc=(0.55, 0.0, 0.0), rot=(0, 0, 0.22), scale=1.18)
    import_ph_centered("chinese_stool", loc=(0.08, -0.45, 0.0), rot=(0, 0, 0.55), scale=1.02)
    import_ph_centered("chinese_stool", loc=(1.02, 0.38, 0.0), rot=(0, 0, -2.2), scale=1.02)
    # Table top of scaled chinese_tea_table (0.50 * 1.18 = ~0.59m)
    import_ph_centered("pot_enamel_01", loc=(0.52, 0.02, 0.59), rot=(0, 0, 0.4), scale=1.28)
    # Soup bowls on table
    for bx, by in [(0.34, -0.14), (0.72, 0.14)]:
        bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.075, depth=0.055, location=(bx, by, 0.618))
        bw = bpy.context.active_object; smooth_shade(bw); bw.data.materials.append(m_ceramic)
        bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.064, depth=0.01, location=(bx, by, 0.640))
        sp = bpy.context.active_object; smooth_shade(sp); sp.data.materials.append(m_soup)

    bake_ao_and_export("hero_dawn_wash_set", ao_res=1024, ao_dist=0.75, tex_size=1024, samples=26)


# ------------------------------------------------------------------
# 8. hero_archive_rack.glb (Field Literature Rack + Desk + ZV-E1 Monitor + 7 Binders)
# ------------------------------------------------------------------
def build_archive_rack():
    reset_scene()
    m_atlas = make_pbr_img_mat("LiteratureBooksAtlas", V4_TEX / "archive_book_atlas.png", roughness=0.45, emit_str=0.22)
    m_screen = make_pbr_img_mat("FieldMonitorScreen", V4_TEX / "sign_monitor_screen.png", roughness=0.18, emit_str=0.85)
    m_casing = make_mat("MonitorCasing", (0.09, 0.11, 0.14), roughness=0.42, metallic=0.65)
    m_pages = make_mat("PaperBlock", (0.90, 0.87, 0.80), roughness=0.85)

    # Wooden desk scaled to proper 0.77m worktable height (0.55 * 1.40)
    import_ph_centered("WoodenTable_01", loc=(0.38, 0.0, 0.0), rot=(0, 0, 0.0), scale=(1.05, 1.35, 1.40))
    import_ph_centered("desk_lamp_arm_01", loc=(-0.28, 0.18, 0.77), rot=(0, 0, -0.75), scale=0.92)
    # Field production monitor on desk
    add_box((0.55, 0.14, 0.79), (0.28, 0.18, 0.03), m_casing, 0.005)
    add_box((0.55, 0.18, 0.90), (0.05, 0.05, 0.22), m_casing, 0.004)
    add_box((0.55, 0.14, 1.06), (0.52, 0.05, 0.34), m_casing, 0.01)
    bpy.ops.mesh.primitive_plane_add(size=1.0, location=(0.55, 0.11, 1.06), rotation=(math.pi / 2, 0, 0))
    ms = bpy.context.active_object; ms.scale = (0.48, 0.30, 1.0); ms.data.materials.append(m_screen)

    # Worn metal archive rack standing left of desk + metal waterproof tool chest
    import_ph_centered("worn_metal_rack", loc=(-0.98, 0.10, 0.0), rot=(0, 0, 0.18), scale=1.02)
    import_ph_centered("metal_tool_chest", loc=(0.45, -0.58, 0.0), rot=(0, 0, -0.25), scale=1.05)

    # 7 Distinct 3D Hardcover Research Binders standing upright on desk (mapped cleanly across UV slice i/7..(i+1)/7!)
    for i in range(7):
        bx = -0.10 + i * 0.068
        bz = 0.95
        b = add_box((bx, -0.08, bz), (0.055, 0.26, 0.36), m_pages, 0.004)
        # Front spine/cover plate mapped to slice i of archive_book_atlas.png
        bpy.ops.mesh.primitive_plane_add(size=1.0, location=(bx, -0.213, bz), rotation=(math.pi / 2, 0, 0))
        sp = bpy.context.active_object; sp.scale = (0.052, 0.34, 1.0); sp.data.materials.append(m_atlas)
        uv = sp.data.uv_layers.active.data
        u0, u1 = i / 7.0, (i + 1) / 7.0
        for p in sp.data.polygons:
            for li in p.loop_indices:
                vx = sp.data.vertices[sp.data.loops[li].vertex_index].co.x
                vy = sp.data.vertices[sp.data.loops[li].vertex_index].co.y
                uv[li].uv = (u0 if vx < 0 else u1, 0.0 if vy < 0 else 1.0)

    bake_ao_and_export("hero_archive_rack", ao_res=1024, ao_dist=0.80, tex_size=1024, samples=26)


# ------------------------------------------------------------------
# 9. hero_handtruck.glb (Handtruck with detailed handwritten/taped EPS fish boxes & blue crate)
# ------------------------------------------------------------------
def build_handtruck():
    reset_scene()
    E = make_eps_mats()
    import_ph_centered("industrial_storage_cart", loc=(0, 0, 0), rot=(0, 0, 0), scale=0.88)
    make_styrofoam_box(
        (0.0, 0.0, 0.24), 0.0, E["m_foam"], E["m_rib"], m_tape=E["m_tape"], open_top=False,
        m_side=E["m_side_a"], m_top=E["m_top"], m_wet_base=E["m_wet_base"],
    )
    make_styrofoam_box(
        (0.0, 0.0, 0.60), 0.04, E["m_foam"], E["m_rib"], m_tape=E["m_tape"], open_top=False,
        m_side=E["m_side_b"], m_top=E["m_top"], m_wet_base=E["m_wet_base"], ajar_lid=True, m_ice=E["m_ice"],
    )
    import_ph_centered("plastic_crate_02", loc=(0.0, 0.0, 0.96), rot=(0, 0, 0.05), scale=1.12, tint=(0.14, 0.38, 0.78))
    bake_ao_and_export("hero_handtruck", ao_res=512, ao_dist=0.70, tex_size=1024, samples=24)


# ------------------------------------------------------------------
# 10. hero_market_clutter.glb (Street fish-crate cluster: detailed EPS boxes + ice/silver fish + red/blue crates)
# ------------------------------------------------------------------
def build_market_clutter():
    reset_scene()
    E = make_eps_mats()
    make_styrofoam_box(
        (0.0, 0.0, 0.0), 0.12, E["m_foam"], E["m_rib"], m_tape=E["m_tape"], open_top=False,
        m_side=E["m_side_a"], m_top=E["m_top"], m_wet_base=E["m_wet_base"],
    )
    make_styrofoam_box(
        (0.02, -0.01, 0.36), -0.06, E["m_foam"], E["m_rib"], m_tape=E["m_tape"], open_top=True,
        m_side=E["m_side_b"], m_wet_base=E["m_wet_base"], m_ice=E["m_ice"], m_fish=E["m_fish"], m_eye=E["m_eye"],
    )
    make_styrofoam_box(
        (0.82, 0.18, 0.0), -0.25, E["m_foam"], E["m_rib"], m_tape=E["m_tape"], open_top=True,
        m_side=E["m_side_a"], m_wet_base=E["m_wet_base"], m_ice=E["m_ice"], m_fish=E["m_fish"], m_eye=E["m_eye"],
    )
    import_ph_centered("plastic_crate_01", loc=(-0.72, -0.15, 0.0), rot=(0, 0, 0.35), scale=1.22, tint=(0.82, 0.16, 0.14))
    import_ph_centered("plastic_crate_02", loc=(-0.74, -0.14, 0.31), rot=(0, 0, -0.15), scale=1.18, tint=(0.14, 0.38, 0.78))
    import_ph_centered("wooden_crate_01", loc=(0.88, -0.52, 0.0), rot=(0, 0, 0.42), scale=0.88)
    bake_ao_and_export("hero_market_clutter", ao_res=1024, ao_dist=0.80, tex_size=1024, samples=26)


if __name__ == "__main__":
    import sys
    only = set()
    if "--only" in sys.argv:
        idx = sys.argv.index("--only")
        if idx + 1 < len(sys.argv):
            only = {x.strip() for x in sys.argv[idx + 1].split(",") if x.strip()}

    jobs = [
        ("shophouse_a", build_shophouse_3f_a),
        ("shophouse_b", build_shophouse_3f_b),
        ("shutter", build_shutter_door),
        ("taiwan_truck", build_taiwan_truck),
        ("reefer_truck", build_reefer_truck),
        ("hanging_scale", build_hanging_scale),
        ("dawn_wash", build_dawn_wash_set),
        ("archive_rack", build_archive_rack),
        ("handtruck", build_handtruck),
        ("market_clutter", build_market_clutter),
    ]
    for name, fn in jobs:
        if not only or name in only:
            print(f">>> Building {name} ...", flush=True)
            fn()
    print("ALL_V4_1TO1_BLENDER_GLBS_DONE", flush=True)
