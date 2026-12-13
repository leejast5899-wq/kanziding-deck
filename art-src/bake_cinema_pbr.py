"""
100% Free Studio-Grade 3D PBR + Cycles Metal GPU Ambient Occlusion Baking Pipeline
for 《凌晨兩點的崁仔頂》 (kanziding-deck-tripo-v2).

Reads untouched GLBs from /tmp/kz_pbr_cache/orig_glb/, enriches every material with
Poly Haven CC0 Normal maps + Cycles 64-sample Metal GPU Baked AO on a dedicated UV_Bake
(UV1) while keeping original UV0 (PaletteMaterial / BaseColor / Roughness) intact,
exports to /tmp/kz_pbr_cache/baked_raw/, and optimizes to deck/assets/*.glb via gltf-transform.
"""
import math
import os
import subprocess
from pathlib import Path
import bpy

ORIG_DIR = Path("/tmp/kz_pbr_cache/orig_glb")
TEX_DIR = Path("/tmp/kz_pbr_cache/textures")
BAKED_RAW_DIR = Path("/tmp/kz_pbr_cache/baked_raw")
OUT_ASSETS_DIR = Path(os.path.expanduser("~/.gemini/antigravity/scratch/kanziding-deck-tripo-v2/deck/assets"))

BAKED_RAW_DIR.mkdir(parents=True, exist_ok=True)

HERO_1024 = {"hero_arcade_bay", "hero_auction_crate", "hero_bedroom_1am"}
AO_DIST = {
    "hero_arcade_bay": 1.20,
    "hero_mkt_keelung": 0.85,
    "hero_mkt_metro": 0.85,
    "hero_mkt_port": 0.85,
    "hero_bedroom_1am": 0.80,
    "hero_fishing_boat": 0.85,
    "hero_sushi_counter": 0.70,
}

SKIP_NORMAL_MATS = {
    "AlarmFace0045", "CamLCD", "ClockDial", "AmberGlow", "CyanGlow",
    "HalogenArcade", "ElecClock", "BlueGlass", "BayGlow", "WarmWindow",
    "ContactSheet", "FilmStrip",
}


def setup_cycles_metal(scene):
    scene.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "METAL"
    prefs.get_devices()
    metal_found = False
    for d in prefs.devices:
        is_metal = (d.type == "METAL")
        d.use = is_metal
        if is_metal:
            metal_found = True
    scene.cycles.device = "GPU" if metal_found else "CPU"
    scene.cycles.samples = 64
    scene.cycles.use_denoising = False


def pick_normal_profile(model_stem: str, mat):
    """Return (texture_category, strength, uv_scale) or None to skip normal map."""
    name = mat.name
    if name in SKIP_NORMAL_MATS:
        return None

    # Check clearcoat (glossy rain boots, wet surfaces, lenses)
    bsdf = next((n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None) if mat.use_nodes else None
    clearcoat = 0.0
    if bsdf and "Coat Weight" in bsdf.inputs:
        clearcoat = float(bsdf.inputs["Coat Weight"].default_value)

    if name in {"TaiwanBrick", "MiniBrick", "HarborWall"}:
        return ("brick", 0.55, 3.0)
    if name in {"ArcadeTimber", "PalletWood", "WalnutWood", "HinokiWood", "BoatHull", "CabinCream", "BambooBasket"}:
        return ("wood", 0.42, 3.0)
    if name in {"DarkStone", "ModernConcrete", "HarborDome", "TileRoof"}:
        return ("concrete", 0.45, 3.0)
    if name in {"Brass", "DarkSteel", "SteelFrame", "BoatBrass"}:
        return ("metal", 0.25, 4.0)
    if name in {"MarketTowel", "TowelStriped"}:
        return ("fabric", 0.28, 6.0)
    if name == "MaquetteResinSkin":
        # Ultra-fine museum plaster/resin micro-grain (zero uncanny noise)
        return ("concrete", 0.07, 9.0)
    if name == "MackerelSkin":
        return ("metal", 0.14, 6.0)

    # PaletteMaterial* fallbacks by model type
    if model_stem.startswith("maquette_"):
        if clearcoat > 0.25:
            return ("concrete", 0.08, 6.0)
        return ("fabric", 0.22, 5.5)
    if model_stem in {"hero_zv_e1_rig", "hero_handtruck", "hero_clock_24h", "hero_cinema_reel"}:
        if clearcoat > 0.4:
            return None
        return ("metal", 0.26, 4.0)
    if model_stem == "hero_arcade_bay":
        return ("concrete", 0.42, 3.2)
    if model_stem in {"hero_bedroom_1am", "hero_sushi_counter", "hero_auction_crate"}:
        if clearcoat > 0.4:
            return ("concrete", 0.10, 5.0)
        return ("fabric" if model_stem == "hero_bedroom_1am" else "wood", 0.24, 4.0)

    return ("concrete", 0.25, 3.5)


def ensure_gltf_ao_group():
    ng = bpy.data.node_groups.get("glTF Material Output")
    if ng is None:
        ng = bpy.data.node_groups.new("glTF Material Output", "ShaderNodeTree")
        ng.interface.new_socket(name="Occlusion", in_out="INPUT", socket_type="NodeSocketFloat")
    return ng


def process_glb(src_path: Path):
    stem = src_path.stem
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(src_path))
    scene = bpy.context.scene
    setup_cycles_metal(scene)

    meshes = [o for o in scene.objects if o.type == "MESH"]
    if not meshes:
        print(f"SKIP {stem}: no meshes")
        return

    # 1. Preserve UV0 if present; create UV_Bake via Smart UV Project across all meshes
    had_uv0 = all(bool(o.data.uv_layers) for o in meshes)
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
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.02)
    bpy.ops.object.mode_set(mode="OBJECT")

    # If original model had no UV0 at all, copy UV_Bake into UVMap too
    if not had_uv0:
        for o in meshes:
            uv0 = o.data.uv_layers[0]
            uvb = o.data.uv_layers["UV_Bake"]
            for i in range(len(uv0.data)):
                uv0.data[i].uv = uvb.data[i].uv

    # 2. Bake Cycles AO onto shared image
    res = 1024 if stem in HERO_1024 else 512
    ao_img = bpy.data.images.new(f"{stem}_BakedAO", width=res, height=res)

    for m in bpy.data.materials:
        if not m.use_nodes:
            continue
        nt = m.node_tree
        for n in nt.nodes:
            n.select = False
        tex = nt.nodes.new("ShaderNodeTexImage")
        tex.name = "Baked_AO_Tex"
        tex.image = ao_img
        nt.nodes.active = tex
        tex.select = True

    world = bpy.data.worlds.new("AO_World")
    scene.world = world
    world.light_settings.distance = AO_DIST.get(stem, 0.60)
    bpy.ops.object.bake(type="AO", use_clear=True, margin=4)

    # 3. Wire AO (to glTF Occlusion on UV_Bake) + load shared Poly Haven Normal maps (on UV_Bake)
    ao_img.colorspace_settings.name = "Non-Color"
    gltf_ng = ensure_gltf_ao_group()
    loaded_normals = {}

    for m in bpy.data.materials:
        if not m.use_nodes:
            continue
        nt = m.node_tree
        uv_node = nt.nodes.new("ShaderNodeUVMap")
        uv_node.uv_map = "UV_Bake"

        ao_tex = nt.nodes.get("Baked_AO_Tex")
        if ao_tex:
            nt.links.new(uv_node.outputs["UV"], ao_tex.inputs["Vector"])
            gnode = nt.nodes.new("ShaderNodeGroup")
            gnode.node_tree = gltf_ng
            nt.links.new(ao_tex.outputs["Color"], gnode.inputs["Occlusion"])

        prof = pick_normal_profile(stem, m)
        bsdf = next((n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"), None)
        if prof and bsdf:
            cat, strength, uv_scale = prof
            nor_path = TEX_DIR / cat / "nor_gl.jpg"
            if nor_path.exists():
                if cat not in loaded_normals:
                    img = bpy.data.images.load(str(nor_path))
                    img.colorspace_settings.name = "Non-Color"
                    loaded_normals[cat] = img
                nor_tex = nt.nodes.new("ShaderNodeTexImage")
                nor_tex.image = loaded_normals[cat]
                map_node = nt.nodes.new("ShaderNodeMapping")
                map_node.inputs["Scale"].default_value = (uv_scale, uv_scale, uv_scale)
                nt.links.new(uv_node.outputs["UV"], map_node.inputs["Vector"])
                nt.links.new(map_node.outputs["Vector"], nor_tex.inputs["Vector"])
                nor_node = nt.nodes.new("ShaderNodeNormalMap")
                nor_node.inputs["Strength"].default_value = strength
                nt.links.new(nor_tex.outputs["Color"], nor_node.inputs["Color"])
                nt.links.new(nor_node.outputs["Normal"], bsdf.inputs["Normal"])

    # Restore UV0 as active before export
    for o in meshes:
        o.data.uv_layers.active = o.data.uv_layers[0]

    raw_out = BAKED_RAW_DIR / f"{stem}.glb"
    bpy.ops.export_scene.gltf(
        filepath=str(raw_out),
        export_format="GLB",
        export_apply=True,
        export_yup=True,
        export_materials="EXPORT",
        export_texcoords=True,
        export_normals=True,
    )

    # 4. Optimize with gltf-transform (preserve geometry with --simplify false, compress textures to WebP)
    tex_size = "1024" if stem in HERO_1024 else "512"
    final_out = OUT_ASSETS_DIR / f"{stem}.glb"
    cmd = [
        "/Users/leejast/.local/bin/gltf-transform",
        "optimize",
        str(raw_out),
        str(final_out),
        "--simplify", "false",
        "--compress", "false",
        "--texture-compress", "webp",
        "--texture-size", tex_size,
    ]
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
    print(f"BAKED_OK {stem:28s} | res={res} | {raw_out.stat().st_size/1024:.0f}KB -> {final_out.stat().st_size/1024:.0f}KB")


if __name__ == "__main__":
    glbs = sorted(ORIG_DIR.glob("*.glb"))
    print(f"Starting Cycles PBR + AO bake for {len(glbs)} GLBs...")
    for p in glbs:
        process_glb(p)
    print("ALL_19_GLBS_BAKED_DONE")
