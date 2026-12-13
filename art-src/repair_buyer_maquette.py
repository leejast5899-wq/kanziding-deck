"""
Repair the single-image-to-3D chest/hand protrusion artifact on deck/assets/maquette_buyer.glb
inside Blender 5.3.1, preserving primary UV0, packed WebP texture, and exact 1.72m grounded scale.
Raw intermediate exports to external SSD; final WebP-compressed non-Draco GLB overwrites deck/assets/maquette_buyer.glb.
"""
from __future__ import annotations
import math
import os
import subprocess
from pathlib import Path
import bpy
import bmesh
from mathutils import Vector

ROOT = Path(os.path.expanduser("~/.gemini/antigravity/scratch/kanziding-deck-1to1-v4"))
SRC_GLB = ROOT / "deck" / "assets" / "maquette_buyer.glb"
RAW_OUT = Path("/Volumes/T7 ＢＬＵＥ/kanziding_real_v3_cache/v4_1to1_cache/raw_3d/maquette_buyer_repaired_raw.glb")
FINAL_GLB = ROOT / "deck" / "assets" / "maquette_buyer.glb"
GLTF_TRANSFORM = "/Users/leejast/.local/bin/gltf-transform"


def smoothstep(edge0: float, edge1: float, x: float) -> float:
    t = max(0.0, min(1.0, (x - edge0) / max(1e-6, edge1 - edge0)))
    return t * t * (3.0 - 2.0 * t)


def repair_buyer():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(SRC_GLB))
    imported = [o for o in bpy.data.objects if o not in before and o.type == "MESH"]
    bpy.context.view_layer.update()

    if not imported:
        raise RuntimeError(f"No mesh found in {SRC_GLB}")

    obj = imported[0]
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

    me = obj.data
    bm = bmesh.new()
    bm.from_mesh(me)
    bm.verts.ensure_lookup_table()

    # Smoothly retract the anomalous forward black lump sticking out in front of the chest/hand
    # Diagnostic profile showed normal chest/waist contour at Y ~ -0.13..-0.145, while the melted lump
    # jutted out to Y = -0.293 across Z in [0.96, 1.38], X in [-0.14, +0.26].
    affected = set()
    retracted_count = 0
    for v in bm.verts:
        x, y, z = v.co.x, v.co.y, v.co.z
        # Spatial weight mask covering the chest/hand protrusion zone cleanly
        wz = smoothstep(0.92, 1.02, z) * (1.0 - smoothstep(1.32, 1.41, z))
        wx = smoothstep(-0.22, -0.08, x) * (1.0 - smoothstep(0.20, 0.30, x))
        w = wx * wz
        if w <= 0.001:
            continue

        # Target natural curved torso front surface Y_limit(x, z):
        # Gently curves back toward shoulders (z=1.38 -> y=-0.055) and side ribs (|x| larger -> y less negative)
        z_t = max(0.0, min(1.0, (z - 0.96) / 0.42))
        y_center = -0.148 + 0.082 * (z_t ** 1.65)
        y_limit = y_center + 0.16 * (x * x)

        if y < y_limit:
            # Blend smoothly toward natural chest surface
            new_y = y + (y_limit - y) * (0.94 * w)
            # Slightly tuck sideways flare on the right chest lump if extreme
            if x > 0.02 and y < -0.18:
                v.co.x = x - (x - 0.02) * 0.08 * w
            v.co.y = new_y
            affected.add(v)
            retracted_count += 1

    # Expand selection by 2 rings so Laplacian smoothing feathers seamlessly into surrounding jacket
    smooth_verts = set(affected)
    for _ in range(2):
        ring = set()
        for v in smooth_verts:
            for e in v.link_edges:
                ring.add(e.other_vert(v))
        smooth_verts |= ring

    if smooth_verts:
        for _ in range(8):
            bmesh.ops.smooth_vert(
                bm,
                verts=list(smooth_verts),
                factor=0.48,
                use_axis_x=True,
                use_axis_y=True,
                use_axis_z=False,  # Preserve vertical proportions & UV alignment
            )

    bm.normal_update()
    bm.to_mesh(me)
    bm.free()

    for p in me.polygons:
        p.use_smooth = True
    me.update()

    # Keep primary UV0 active & pack all embedded images before export (Blender Iron Rule)
    if me.uv_layers:
        me.uv_layers.active = me.uv_layers[0]
    for img in bpy.data.images:
        if not img.packed_file and img.filepath:
            try:
                img.pack()
            except Exception:
                pass
        elif not img.packed_file and img.has_data:
            try:
                img.pack()
            except Exception:
                pass

    # Print post-repair chest Y profile to verify lump removal
    pts = [v.co for v in me.vertices]
    for band in (5, 6, 7, 8):
        b0, b1 = 1.72 * band / 10.0, 1.72 * (band + 1) / 10.0
        bp = [p for p in pts if b0 <= p.z <= b1]
        if bp:
            print(f"POST Z {band*10:2d}-{(band+1)*10:3d}% ({b0:.2f}..{b1:.2f}): Y=[{min(p.y for p in bp):+.3f},{max(p.y for p in bp):+.3f}]", flush=True)
    print(f"RETRACTED_VERTS={retracted_count} SMOOTHED_VERTS={len(smooth_verts)}", flush=True)

    RAW_OUT.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=str(RAW_OUT),
        export_format="GLB",
        export_apply=True,
        export_yup=True,
        export_materials="EXPORT",
    )
    subprocess.run(
        [
            GLTF_TRANSFORM, "optimize",
            str(RAW_OUT), str(FINAL_GLB),
            "--simplify", "false",
            "--compress", "false",
            "--texture-compress", "webp",
            "--texture-size", "1024",
        ],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.PIPE,
    )
    print(f"REPAIR_BUYER_OK: {RAW_OUT.stat().st_size//1024}KB -> {FINAL_GLB.stat().st_size//1024}KB", flush=True)


if __name__ == "__main__":
    repair_buyer()
