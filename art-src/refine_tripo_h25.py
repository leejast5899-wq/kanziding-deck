"""
Blender 5.3.1 batch refinement for Tripo H2.5 free-tier GLB models (isolated output).
- Imports raw Tripo H2.5 GLBs (non-destructive read from kanziding-deck/art-src/tripo_h25_raw/)
- Smooth shading + clean decimation to ~12k-15k triangles (preserving 1024x1024 PBR basecolor/normal/rm maps)
- Centers XZ on foot-grounded pivot and ensures exact Z=0 grounding
- Exports refined GLBs to kanziding-deck-tripo-v2/art-src/tripo_h25_refined/
"""
import math
import os
from pathlib import Path
import bpy
from mathutils import Vector

RAW_DIR = Path(os.path.expanduser("~/.gemini/antigravity/scratch/kanziding-deck/art-src/tripo_h25_raw"))
OUT_DIR = Path(os.path.expanduser("~/.gemini/antigravity/scratch/kanziding-deck-tripo-v2/art-src/tripo_h25_refined"))
OUT_DIR.mkdir(parents=True, exist_ok=True)

# Optional yaw adjustments (radians around Z in Blender) if a model needs front alignment toward -Y (Three.js +Z).
# Verified from vertex distribution & 4-side render: Tripo H2.5 faces -Y by default (dp lens points -Y, feet align X).
YAW_FIX = {
    "auctioneer": 0.0,
    "buyer": 0.0,
    "dp": 0.0,
    "sound": 0.0,
}

TARGET_FACES = 14000


def refine_one(short_name: str):
    src = RAW_DIR / f"tripo_h25_{short_name}.glb"
    if not src.exists():
        print(f"SKIP {short_name}: missing {src}")
        return

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(src))

    meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    if not meshes:
        print(f"ERROR {short_name}: no meshes")
        return

    # 1. Smooth shade & smart decimate to TARGET_FACES
    total_f = sum(len(m.data.polygons) for m in meshes)
    ratio = min(1.0, TARGET_FACES / max(1, total_f))
    for m in meshes:
        for p in m.data.polygons:
            p.use_smooth = True
        if ratio < 0.98:
            dec = m.modifiers.new("Decimate", type="DECIMATE")
            dec.ratio = ratio
            dec.use_collapse_triangulate = True

    # 2. Apply optional yaw fix & center XZ on feet + ground min_z = 0
    bpy.context.view_layer.update()
    roots = [o for o in bpy.context.scene.objects if o.parent is None]
    yaw = YAW_FIX.get(short_name, 0.0)
    if abs(yaw) > 1e-4:
        for r in roots:
            r.rotation_euler.z += yaw
        bpy.context.view_layer.update()

    # Compute world-space bounds & foot-region center for natural pivot
    all_pts = [m.matrix_world @ Vector(c) for m in meshes for c in m.bound_box]
    min_z = min(p.z for p in all_pts)
    max_z = max(p.z for p in all_pts)
    h = max_z - min_z
    foot_verts = []
    for m in meshes:
        mw = m.matrix_world
        for v in m.data.vertices:
            wp = mw @ v.co
            if wp.z < min_z + h * 0.12:
                foot_verts.append(wp)
    if foot_verts:
        cx = sum(p.x for p in foot_verts) / len(foot_verts)
        cy = sum(p.y for p in foot_verts) / len(foot_verts)
    else:
        cx = 0.5 * (min(p.x for p in all_pts) + max(p.x for p in all_pts))
        cy = 0.5 * (min(p.y for p in all_pts) + max(p.y for p in all_pts))

    for r in roots:
        r.location.x -= cx
        r.location.y -= cy
        r.location.z -= min_z

    # 3. Export refined GLB
    out = OUT_DIR / f"tripo_{short_name}_mid.glb"
    bpy.ops.export_scene.gltf(
        filepath=str(out),
        export_format="GLB",
        export_apply=True,
        export_yup=True,
        export_materials="EXPORT",
    )
    print(f"REFINED {short_name:12s}: {total_f:6d} -> ~{int(total_f * ratio):5d} faces | h={h:.3f}m | {out.stat().st_size / 1024:.1f} KB")


if __name__ == "__main__":
    for name in ["auctioneer", "buyer", "dp", "sound"]:
        refine_one(name)
    print("BLENDER_REFINE_ALL_DONE")
