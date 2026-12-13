"""Calibrate TRELLIS 360° 3D character GLB & sculpt volumetric 3D relief figurines for all remaining cast in Blender 5.3.1."""
import math
import os
from pathlib import Path
import numpy as np
import bpy
import bmesh
from mathutils import Vector

ROOT = Path(os.path.expanduser("~/.gemini/antigravity/scratch/kanziding-deck"))
ASSETS = ROOT / "deck" / "assets"
RAW_DIR = ROOT / "art-src" / "glb_raw"
OUT_RAW = ROOT / "art-src" / "glb_cast_raw"
OUT_RAW.mkdir(parents=True, exist_ok=True)


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def export_glb(filename: str):
    path = OUT_RAW / filename
    bpy.ops.export_scene.gltf(
        filepath=str(path),
        export_format="GLB",
        export_apply=True,
        export_yup=True,
        export_materials="EXPORT",
    )
    print(f"EXPORTED: {path.name} ({path.stat().st_size / 1024:.1f} KB)")
    return path


def fix_trellis_auctioneer():
    """Fix TRELLIS glTF Metallic=1.0/Roughness=1.0 dark-metal bug & ground cleanly at Z=0."""
    src = RAW_DIR / "cast_auctioneer_3d.glb"
    if not src.exists():
        print("SKIP_TRELLIS: missing", src)
        return False

    reset_scene()
    bpy.ops.import_scene.gltf(filepath=str(src))

    # Fix PBR material parameters so diffuse paper-diorama colors shine under HDRI + halogen lights
    for m in bpy.data.materials:
        if not m.node_tree:
            continue
        bsdf = m.node_tree.nodes.get("Principled BSDF")
        if bsdf:
            if not bsdf.inputs["Metallic"].is_linked:
                bsdf.inputs["Metallic"].default_value = 0.04
            if not bsdf.inputs["Roughness"].is_linked:
                bsdf.inputs["Roughness"].default_value = 0.72
            if "Coat Weight" in bsdf.inputs:
                bsdf.inputs["Coat Weight"].default_value = 0.0

    # Ground bounding box bottom-center to (0, 0, 0) and ensure smooth shading
    meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    pts = [o.matrix_world @ Vector(c) for o in meshes for c in o.bound_box]
    min_z = min(p.z for p in pts)
    cx = 0.5 * (min(p.x for p in pts) + max(p.x for p in pts))
    cy = 0.5 * (min(p.y for p in pts) + max(p.y for p in pts))

    roots = [o for o in bpy.context.scene.objects if o.parent is None]
    for r in roots:
        r.location.x -= cx
        r.location.y -= cy
        r.location.z -= min_z
    for m in meshes:
        for p in m.data.polygons:
            p.use_smooth = True

    export_glb("cast_auctioneer_3d.glb")
    return True


def edt_1d_sq(f: np.ndarray) -> np.ndarray:
    """Exact 1D squared Euclidean distance transform (Felzenszwalb & Huttenlocher, O(n))."""
    n = f.shape[0]
    v = np.zeros(n, dtype=np.int32)
    z = np.zeros(n + 1, dtype=np.float64)
    k = 0
    v[0] = 0
    z[0] = -1e18
    z[1] = 1e18
    for q in range(1, n):
        fq = f[q]
        while True:
            vk = v[k]
            s = ((fq + q * q) - (f[vk] + vk * vk)) / (2.0 * (q - vk))
            if s <= z[k]:
                k -= 1
            else:
                break
        k += 1
        v[k] = q
        z[k] = s
        z[k + 1] = 1e18
    d = np.empty(n, dtype=np.float64)
    k = 0
    for q in range(n):
        while z[k + 1] < q:
            k += 1
        vk = v[k]
        d[q] = (q - vk) * (q - vk) + f[vk]
    return d


def edt_2d(mask: np.ndarray) -> np.ndarray:
    """Exact 2D Euclidean distance to nearest False pixel for a boolean foreground mask."""
    h, w = mask.shape
    inf = 1e12
    f = np.where(mask, inf, 0.0)
    tmp = np.empty_like(f)
    for x in range(w):
        tmp[:, x] = edt_1d_sq(f[:, x])
    out = np.empty_like(f)
    for y in range(h):
        out[y, :] = edt_1d_sq(tmp[y, :])
    return np.sqrt(np.maximum(out, 0.0))


def box_blur(arr: np.ndarray, radius: int = 2) -> np.ndarray:
    """Fast separable box blur in pure NumPy."""
    if radius <= 0:
        return arr
    k = 2 * radius + 1
    p = np.pad(arr, ((radius, radius), (radius, radius)), mode="edge")
    # Horizontal
    cs = np.cumsum(p, axis=1)
    cs = np.pad(cs, ((0, 0), (1, 0)), mode="constant")
    h_blur = (cs[:, k:] - cs[:, :-k]) / k
    # Vertical
    cs2 = np.cumsum(h_blur, axis=0)
    cs2 = np.pad(cs2, ((1, 0), (0, 0)), mode="constant")
    return (cs2[k:, :] - cs2[:-k, :]) / k


def build_volumetric_3d_cast(stem: str, grid_h: int = 128, max_half_depth: float = 0.095):
    """Build a sculpted, pillow-inflated, dual-sided volumetric 3D paper-diorama figurine from RGBA webp."""
    src_img = ASSETS / f"{stem}.webp"
    if not src_img.exists():
        print("MISSING:", src_img)
        return

    reset_scene()

    # Load RGBA texture in Blender and downsample cleanly to grid_h x grid_w
    img = bpy.data.images.load(str(src_img))
    img.pack()
    iw, ih = img.size[0], img.size[1]
    aspect = iw / max(1, ih)
    grid_w = max(24, int(round(grid_h * aspect)))

    # Blender stores pixels bottom-to-top, RGBA float32
    raw = np.array(img.pixels[:], dtype=np.float32).reshape(ih, iw, 4)

    # Sample RGBA onto (grid_h, grid_w) grid using bilinear coordinate sampling
    ys = np.linspace(0, ih - 1, grid_h).astype(np.int32)
    xs = np.linspace(0, iw - 1, grid_w).astype(np.int32)
    sub = raw[np.ix_(ys, xs)]  # shape (grid_h, grid_w, 4), y=0 is bottom (feet)
    alpha = sub[..., 3]
    luma = 0.299 * sub[..., 0] + 0.587 * sub[..., 1] + 0.114 * sub[..., 2]

    # Slightly erode/clean stray alpha fringe and pad 1-pixel border of False
    fg = alpha > 0.35
    fg[0, :] = False
    fg[-1, :] = False
    fg[:, 0] = False
    fg[:, -1] = False

    # Compute exact distance from silhouette boundary -> smooth rounded 3D organic volume!
    dist = edt_2d(fg)
    # Normalize against typical body half-width (~18% of height) for natural sculptural roundness
    ref_r = max(4.0, grid_h * 0.10)
    norm_d = np.clip(dist / ref_r, 0.0, 1.0)
    # Elliptical dome profile: steep rounded edge like sculpted clay/puffed paper, smooth plateau
    dome = np.sqrt(np.clip(2.0 * norm_d - norm_d * norm_d, 0.0, 1.0))
    # Smooth the height field twice for organic continuous shading normals
    dome = box_blur(box_blur(dome, 2), 1)
    # Subtle micro-relief from artwork luminance (brighter highlights sit slightly prouder)
    relief = (box_blur(luma, 1) - 0.5) * 0.012 * np.clip(norm_d * 2.0, 0.0, 1.0)
    depth_front = np.where(fg, np.maximum(0.014, dome * max_half_depth + relief), 0.0)
    depth_back = np.where(fg, np.maximum(0.014, dome * (max_half_depth * 0.78)), 0.0)

    # Build dual-sided closed 3D mesh with bmesh
    # Coordinates in Blender (Z-up, front faces -Y so glTF export faces +Z!):
    # x in [-aspect/2, +aspect/2], z in [0, 1.0], front y = -depth_front, back y = +depth_back
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")

    # Find active quads where all 4 corners are foreground
    quad_active = fg[:-1, :-1] & fg[:-1, 1:] & fg[1:, 1:] & fg[1:, :-1]
    vert_used = np.zeros((grid_h, grid_w), dtype=bool)
    vert_used[:-1, :-1] |= quad_active
    vert_used[:-1, 1:] |= quad_active
    vert_used[1:, 1:] |= quad_active
    vert_used[1:, :-1] |= quad_active

    # Create front & back vertices for all used grid vertices
    f_verts = np.full((grid_h, grid_w), None, dtype=object)
    b_verts = np.full((grid_h, grid_w), None, dtype=object)
    u_coords = np.linspace(0.0, 1.0, grid_w)
    v_coords = np.linspace(0.0, 1.0, grid_h)

    for j in range(grid_h):
        z_val = v_coords[j]
        for i in range(grid_w):
            if not vert_used[j, i]:
                continue
            x_val = (u_coords[i] - 0.5) * aspect
            # Check if vertex sits on silhouette boundary (any neighbor quad inactive)
            is_border = (
                j == 0 or j == grid_h - 1 or i == 0 or i == grid_w - 1
                or not (quad_active[j - 1, i - 1] and quad_active[j - 1, i] and quad_active[j, i - 1] and quad_active[j, i])
            )
            yf = -0.008 if is_border else -float(depth_front[j, i])
            yb = 0.008 if is_border else float(depth_back[j, i])
            f_verts[j, i] = bm.verts.new((x_val, yf, z_val))
            b_verts[j, i] = bm.verts.new((x_val, yb, z_val))

    bm.verts.ensure_lookup_table()

    # Material indices: 0 = front/back painted paper art, 1 = brushed gold-foil sculpted edge rim
    # Add front faces (normal pointing -Y) and back faces (normal pointing +Y)
    for j in range(grid_h - 1):
        for i in range(grid_w - 1):
            if not quad_active[j, i]:
                continue
            # Front quad: (i,j) -> (i+1,j) -> (i+1,j+1) -> (i,j+1) gives normal -Y in Blender!
            vs_f = [f_verts[j, i], f_verts[j, i + 1], f_verts[j + 1, i + 1], f_verts[j + 1, i]]
            uvs = [
                (u_coords[i], v_coords[j]),
                (u_coords[i + 1], v_coords[j]),
                (u_coords[i + 1], v_coords[j + 1]),
                (u_coords[i], v_coords[j + 1]),
            ]
            face_f = bm.faces.new(vs_f)
            face_f.material_index = 0
            face_f.smooth = True
            for lp, uv in zip(face_f.loops, uvs):
                lp[uv_layer].uv = uv

            # Back quad: reversed winding gives normal +Y (mirrored artwork cleanly on back!)
            vs_b = [b_verts[j, i], b_verts[j + 1, i], b_verts[j + 1, i + 1], b_verts[j, i + 1]]
            uvs_b = [uvs[0], uvs[3], uvs[2], uvs[1]]
            face_b = bm.faces.new(vs_b)
            face_b.material_index = 0
            face_b.smooth = True
            for lp, uv in zip(face_b.loops, uvs_b):
                lp[uv_layer].uv = uv

            # Stitch gold-foil perimeter rim along any exposed edge of this active quad
            # Bottom edge (j == 0 or quad below inactive)
            if j == 0 or not quad_active[j - 1, i]:
                rf = bm.faces.new((f_verts[j, i + 1], f_verts[j, i], b_verts[j, i], b_verts[j, i + 1]))
                rf.material_index = 1
                rf.smooth = True
            # Top edge
            if j == grid_h - 2 or not quad_active[j + 1, i]:
                rf = bm.faces.new((f_verts[j + 1, i], f_verts[j + 1, i + 1], b_verts[j + 1, i + 1], b_verts[j + 1, i]))
                rf.material_index = 1
                rf.smooth = True
            # Left edge
            if i == 0 or not quad_active[j, i - 1]:
                rf = bm.faces.new((f_verts[j, i], f_verts[j + 1, i], b_verts[j + 1, i], b_verts[j, i]))
                rf.material_index = 1
                rf.smooth = True
            # Right edge
            if i == grid_w - 2 or not quad_active[j, i + 1]:
                rf = bm.faces.new((f_verts[j + 1, i + 1], f_verts[j, i + 1], b_verts[j, i + 1], b_verts[j + 1, i + 1]))
                rf.material_index = 1
                rf.smooth = True

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(f"{stem}_mesh")
    bm.to_mesh(me)
    bm.free()

    obj = bpy.data.objects.new(f"{stem}_3d", me)
    bpy.context.collection.objects.link(obj)

    # Smooth modifier for ultra-clean silhouette & rounded cheeks/shoulders without stair-stepping
    sm = obj.modifiers.new(name="Smooth", type="SMOOTH")
    sm.factor = 0.5
    sm.iterations = 4

    # Material 0: Matte textured hand-cut paper artwork
    mat_art = bpy.data.materials.new(name=f"{stem}_art")
    nt = mat_art.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Roughness"].default_value = 0.74
    bsdf.inputs["Metallic"].default_value = 0.04
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = img
    nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])

    # Material 1: Warm brushed gold-foil paper cut-edge trim
    mat_gold = bpy.data.materials.new(name="GoldFoilEdge")
    g_bsdf = mat_gold.node_tree.nodes.get("Principled BSDF")
    g_bsdf.inputs["Base Color"].default_value = (0.86, 0.70, 0.38, 1.0)
    g_bsdf.inputs["Roughness"].default_value = 0.30
    g_bsdf.inputs["Metallic"].default_value = 0.82

    obj.data.materials.append(mat_art)
    obj.data.materials.append(mat_gold)

    # Decimate lightly (~45% ratio) to keep vertex count crisp & web-fast while preserving smooth silhouette
    dec = obj.modifiers.new(name="Decimate", type="DECIMATE")
    dec.ratio = 0.45

    export_glb(f"{stem}_3d.glb")


if __name__ == "__main__":
    fix_trellis_auctioneer()
    for stem in [
        "cast_buyer",
        "cast_dp",
        "cast_sound",
        "cast_guide",
        "cast_apprentice",
        "cast_auctioneer_inspect",
    ]:
        build_volumetric_3d_cast(stem)
    print("ALL_7_3D_CAST_GLBS_DONE")
