"""
Blender 5.3.1 Calibration + Pixel-Perfect 2K [Front | Back] Atlas UV Projection & Cycles AO Baking
for all 7 Hunyuan3D-2mini reconstructed Taiwanese cast meshes.
"""
import math
import os
import subprocess
import sys
from pathlib import Path
import bpy
from mathutils import Vector

RAW_3D_DIR = Path("/Volumes/T7 ＢＬＵＥ/kanziding_real_v3_cache/raw_3d")
PREV_DIR = Path("/Volumes/T7 ＢＬＵＥ/kanziding_real_v3_cache/previews")
ASSETS_DIR = Path(os.path.expanduser("~/.gemini/antigravity/scratch/kanziding-deck-real-v3/deck/assets"))

ROLES = [
    "auctioneer",
    "auctioneer_inspect",
    "buyer",
    "apprentice",
    "guide",
    "dp",
    "sound",
]

YAW_FIX = 0.0
TARGET_TRIS = 24000


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def setup_cycles_metal(scene, samples=48):
    scene.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "METAL"
    prefs.get_devices()
    metal = False
    for d in prefs.devices:
        d.use = (d.type == "METAL")
        if d.type == "METAL":
            metal = True
    scene.cycles.device = "GPU" if metal else "CPU"
    scene.cycles.samples = samples
    scene.cycles.use_denoising = False


def import_and_ground(glb_path: Path, yaw_rad: float = 0.0):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(glb_path))
    meshes = [o for o in bpy.data.objects if o not in before and o.type == "MESH"]
    bpy.ops.object.select_all(action="DESELECT")
    for o in meshes:
        o.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    if len(meshes) > 1:
        bpy.ops.object.join()
    obj = bpy.context.view_layer.objects.active
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

    # Remove disconnected floaters (keep largest connected mesh component)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.separate(type="LOOSE")
    bpy.ops.object.mode_set(mode="OBJECT")
    parts = [o for o in bpy.context.selected_objects if o.type == "MESH"]
    if len(parts) > 1:
        parts.sort(key=lambda o: len(o.data.polygons), reverse=True)
        obj = parts[0]
        for extra in parts[1:]:
            bpy.data.objects.remove(extra, do_unlink=True)
        bpy.context.view_layer.objects.active = obj

    if abs(yaw_rad) > 1e-4:
        obj.rotation_euler = (0.0, 0.0, yaw_rad)
        bpy.ops.object.transform_apply(location=False, rotation=True, scale=False)

    n_polys = len(obj.data.polygons)
    if n_polys > TARGET_TRIS:
        dec = obj.modifiers.new("Decimate", type="DECIMATE")
        dec.ratio = TARGET_TRIS / n_polys
        dec.use_collapse_triangulate = True
        bpy.ops.object.modifier_apply(modifier=dec.name)

    for p in obj.data.polygons:
        p.use_smooth = True

    pts = [obj.matrix_world @ v.co for v in obj.data.vertices]
    min_z = min(p.z for p in pts)
    max_z = max(p.z for p in pts)
    h = max(1e-4, max_z - min_z)
    foot_pts = [p for p in pts if p.z < min_z + h * 0.10]
    cx = sum(p.x for p in foot_pts) / len(foot_pts) if foot_pts else 0.5 * (min(p.x for p in pts) + max(p.x for p in pts))
    cy = sum(p.y for p in foot_pts) / len(foot_pts) if foot_pts else 0.5 * (min(p.y for p in pts) + max(p.y for p in pts))

    for v in obj.data.vertices:
        v.co.x -= cx
        v.co.y -= cy
        v.co.z -= min_z
    scale_f = 1.72 / h
    for v in obj.data.vertices:
        v.co *= scale_f
    obj.data.update()
    return obj


def bake_character(role: str, yaw_rad: float):
    raw = RAW_3D_DIR / f"{role}_raw.glb"
    atlas_p = PREV_DIR / f"{role}_atlas2k.png"
    if not (raw.exists() and atlas_p.exists()):
        raise FileNotFoundError(f"Missing inputs for {role}: {raw} / {atlas_p}")

    reset_scene()
    scene = bpy.context.scene
    setup_cycles_metal(scene, samples=48)

    obj = import_and_ground(raw, yaw_rad=yaw_rad)
    me = obj.data
    verts = me.vertices
    min_x = min(v.co.x for v in verts)
    max_x = max(v.co.x for v in verts)
    min_z = min(v.co.z for v in verts)
    max_z = max(v.co.z for v in verts)
    span_x = max(1e-4, max_x - min_x)
    span_z = max(1e-4, max_z - min_z)

    # 1. Assign direct 2K [Front | Back] Atlas UVs onto UV0 (UVMap)
    while me.uv_layers:
        me.uv_layers.remove(me.uv_layers[0])
    uv0_layer = me.uv_layers.new(name="UVMap")
    uv0 = uv0_layer.data
    for poly in me.polygons:
        is_front = (poly.normal.y <= 0.10)
        u_base = 0.015 if is_front else 0.515
        for li in poly.loop_indices:
            co = verts[me.loops[li].vertex_index].co
            nx = max(0.0, min(1.0, (co.x - min_x) / span_x))
            nz = max(0.0, min(1.0, (co.z - min_z) / span_z))
            uv0[li].uv = (u_base + 0.47 * nx, 0.005 + 0.99 * nz)

    # 2. Create UV_Bake (UV1) via Smart UV Project for seamless Cycles AO
    uv1_layer = me.uv_layers.new(name="UV_Bake")
    me.uv_layers.active = uv1_layer
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.015)
    bpy.ops.object.mode_set(mode="OBJECT")

    # 3. Build Principled PBR Material with 2K Atlas + Micro Normal + Baked AO
    final_mat = bpy.data.materials.new(f"Cast_{role}_PBR")
    fnt = final_mat.node_tree
    bsdf = fnt.nodes.get("Principled BSDF")
    bsdf.inputs["Roughness"].default_value = 0.74
    bsdf.inputs["Metallic"].default_value = 0.0

    atlas_img = bpy.data.images.load(str(atlas_p))
    atlas_img.colorspace_settings.name = "sRGB"
    atlas_img.pack()
    alb_node = fnt.nodes.new("ShaderNodeTexImage")
    alb_node.image = atlas_img
    uv0_node = fnt.nodes.new("ShaderNodeUVMap")
    uv0_node.uv_map = "UVMap"
    fnt.links.new(uv0_node.outputs["UV"], alb_node.inputs["Vector"])
    fnt.links.new(alb_node.outputs["Color"], bsdf.inputs["Base Color"])

    fab_nor = Path("/tmp/kz_pbr_cache/textures/fabric/nor_gl.jpg")
    if fab_nor.exists():
        fn_img = bpy.data.images.load(str(fab_nor))
        fn_img.colorspace_settings.name = "Non-Color"
        fn_tex = fnt.nodes.new("ShaderNodeTexImage"); fn_tex.image = fn_img
        mp = fnt.nodes.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (7.0, 7.0, 7.0)
        uv1_n = fnt.nodes.new("ShaderNodeUVMap"); uv1_n.uv_map = "UV_Bake"
        fnt.links.new(uv1_n.outputs["UV"], mp.inputs["Vector"])
        fnt.links.new(mp.outputs["Vector"], fn_tex.inputs["Vector"])
        nm = fnt.nodes.new("ShaderNodeNormalMap"); nm.inputs["Strength"].default_value = 0.10
        fnt.links.new(fn_tex.outputs["Color"], nm.inputs["Color"])
        fnt.links.new(nm.outputs["Normal"], bsdf.inputs["Normal"])

    # Bake 1024x1024 Cycles Metal GPU AO on UV_Bake
    ao_img = bpy.data.images.new(f"{role}_AO1K", width=1024, height=1024)
    ao_node = fnt.nodes.new("ShaderNodeTexImage")
    ao_node.image = ao_img
    for n in fnt.nodes:
        n.select = False
    ao_node.select = True
    fnt.nodes.active = ao_node

    obj.data.materials.clear()
    obj.data.materials.append(final_mat)

    world = bpy.data.worlds.new("AO_World")
    scene.world = world
    world.light_settings.distance = 0.45
    scene.cycles.samples = 48
    bpy.ops.object.bake(type="AO", use_clear=True, margin=4)
    ao_img.colorspace_settings.name = "Non-Color"
    ao_img.pack()

    # Wire AO on UV_Bake to glTF Material Output -> Occlusion
    ng = bpy.data.node_groups.get("glTF Material Output")
    if ng is None:
        ng = bpy.data.node_groups.new("glTF Material Output", "ShaderNodeTree")
        ng.interface.new_socket(name="Occlusion", in_out="INPUT", socket_type="NodeSocketFloat")
    uv1_ao = fnt.nodes.new("ShaderNodeUVMap"); uv1_ao.uv_map = "UV_Bake"
    fnt.links.new(uv1_ao.outputs["UV"], ao_node.inputs["Vector"])
    gnode = fnt.nodes.new("ShaderNodeGroup"); gnode.node_tree = ng
    fnt.links.new(ao_node.outputs["Color"], gnode.inputs["Occlusion"])

    # Restore UV0 active for clean glTF export
    me.uv_layers.active = uv0_layer

    # Carbon monopod under DP's camera hands
    if role == "dp":
        m_carbon = bpy.data.materials.new("CarbonMonopod")
        cb = m_carbon.node_tree.nodes.get("Principled BSDF")
        cb.inputs["Base Color"].default_value = (0.04, 0.045, 0.055, 1.0)
        cb.inputs["Roughness"].default_value = 0.32
        cb.inputs["Metallic"].default_value = 0.45
        bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.015, depth=1.18, location=(0.03, -0.22, 0.59))
        pole = bpy.context.active_object
        for p in pole.data.polygons:
            p.use_smooth = True
        pole.data.materials.append(m_carbon)

    raw_baked = RAW_3D_DIR / f"{role}_baked.glb"
    bpy.ops.export_scene.gltf(
        filepath=str(raw_baked),
        export_format="GLB",
        export_apply=True,
        export_yup=True,
        export_materials="EXPORT",
    )

    final_out = ASSETS_DIR / f"maquette_{role}.glb"
    subprocess.run(
        [
            "/Users/leejast/.local/bin/gltf-transform", "optimize",
            str(raw_baked), str(final_out),
            "--simplify", "false",
            "--compress", "false",
            "--texture-compress", "webp",
            "--texture-size", "2048",
        ],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.PIPE,
    )
    print(f"BAKED_CAST_OK {role:20s}: {raw_baked.stat().st_size//1024}KB -> {final_out.stat().st_size//1024}KB", flush=True)


def render_cast_sheet():
    reset_scene()
    scene = bpy.context.scene
    setup_cycles_metal(scene, samples=24)
    scene.render.resolution_x = 2100
    scene.render.resolution_y = 620
    scene.render.image_settings.file_format = "PNG"

    world = bpy.data.worlds.new("SheetWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (0.14, 0.18, 0.25, 1.0)
        bg.inputs["Strength"].default_value = 1.4

    for idx, role in enumerate(ROLES):
        p = ASSETS_DIR / f"maquette_{role}.glb"
        if not p.exists():
            continue
        before = set(bpy.data.objects)
        bpy.ops.import_scene.gltf(filepath=str(p))
        objs = [o for o in bpy.data.objects if o not in before]
        roots = [o for o in objs if o.parent is None]
        for r in roots:
            r.location.x = (idx - 3.0) * 1.15
            r.rotation_euler.z = math.radians(14)

    bpy.ops.object.light_add(type="SUN", location=(3.0, -5.0, 4.5))
    sun = bpy.context.active_object
    sun.data.energy = 3.2
    sun.rotation_euler = (math.radians(58), 0, math.radians(18))

    bpy.ops.object.camera_add(location=(0.0, -10.8, 0.90), rotation=(math.radians(90), 0, 0))
    scene.camera = bpy.context.active_object
    out = PREV_DIR / "cast_final_sheet.png"
    scene.render.filepath = str(out)
    bpy.ops.render.render(write_still=True)
    print(f"CAST_SHEET_RENDERED: {out}", flush=True)


if __name__ == "__main__":
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    only = [a for a in argv if not a.startswith("--")]
    targets = [r for r in ROLES if not only or r in only]
    for r in targets:
        bake_character(r, YAW_FIX)
    render_cast_sheet()
    print("ALL_7_REAL_CAST_CALIBRATED", flush=True)
