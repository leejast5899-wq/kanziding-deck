"""
P1 Cinema-Grade Architectural & Narrative Miniature Props for 《凌晨兩點的崁仔頂》 (Isolated v2):
1. hero_bedroom_1am.glb    — S5 midnight bedroom vignette (walnut bed, sculpted rumpled navy quilt & pillow, glowing 00:45 digital alarm clock, pair of glossy damp market rain boots on mat)
2. hero_mkt_metro.glb      — S2 Taipei/Taichung electronic auction hall miniature (glass facade + glowing #38BDF8 electronic clock)
3. hero_mkt_port.glb       — S2 Donggang/Xingang public harbor dome pavilion miniature
4. hero_mkt_keelung.glb    — S2 Keelung red-brick arched shophouse arcade miniature with warm #FF9233 halogen glow
5. hero_sushi_counter.glb  — S7 Japanese chef Hinoki sushi counter with sculpted yanagiba sashimi knife & ceramic plate
"""
import math
import os
from pathlib import Path
import bpy
import bmesh
from mathutils import Vector

OUT_DIR = Path(os.path.expanduser("~/.gemini/antigravity/scratch/kanziding-deck-tripo-v2/art-src/props_p1"))
OUT_DIR.mkdir(parents=True, exist_ok=True)


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_mat(name, color, roughness=0.65, metallic=0.0, clearcoat=0.0, emission=None, emit_str=0.0):
    mat = bpy.data.materials.new(name=name)
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if clearcoat > 0 and "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = clearcoat
    if emission is not None and emit_str > 0:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emit_str
    return mat


def make_tex_mat(name, w, h, px_fn, roughness=0.72, metallic=0.0, emit_str=0.0):
    mat = bpy.data.materials.new(name=name)
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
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


def smooth_shade(obj, subsurf=0):
    if obj.type == "MESH":
        for p in obj.data.polygons:
            p.use_smooth = True
    if subsurf > 0:
        m = obj.modifiers.new(name="Subsurf", type="SUBSURF")
        m.levels = subsurf
        m.render_levels = subsurf


def box_uv(obj, scale=0.8):
    bpy.context.view_layer.update()
    me = obj.data
    if not me.uv_layers:
        me.uv_layers.new(name="UVMap")
    uv_l = me.uv_layers.active.data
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
            uv_l[li].uv = (u, v)


def mat_walnut():
    def px(u, v, x, y):
        g = math.sin(v * 38.0 + math.sin(u * 9.0) * 1.4) * 0.5 + 0.5
        k = 0.72 + 0.30 * g
        return (0.24 * k, 0.14 * k, 0.08 * k)
    return make_tex_mat("WalnutWood", 128, 128, px, roughness=0.68)


def mat_hinoki():
    def px(u, v, x, y):
        g = math.sin(v * 44.0 + math.sin(u * 6.0) * 0.8) * 0.5 + 0.5
        k = 0.86 + 0.16 * g
        return (min(1.0, 0.84 * k), min(1.0, 0.69 * k), min(1.0, 0.48 * k))
    return make_tex_mat("HinokiWood", 128, 128, px, roughness=0.46)


def mat_brick_mini():
    def px(u, v, x, y):
        row = int(v * 14)
        off = 0.5 if (row % 2 == 1) else 0.0
        fx = (u * 7 + off) % 1.0
        fy = (v * 14) % 1.0
        if fx < 0.07 or fy < 0.12:
            return (0.12, 0.10, 0.09)
        h = math.sin(row * 17.3 + int(u * 7 + off) * 31.1) * 0.5 + 0.5
        return (0.42 + h * 0.14, 0.16 + h * 0.06, 0.12 + h * 0.04)
    return make_tex_mat("MiniBrick", 128, 128, px, roughness=0.82)


def mat_alarm_face():
    """Crisp glowing amber 00:45 digital clock display."""
    # 5x7 pixel font for digits '0', '4', '5', ':'
    FONT = {
        '0': ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
        '4': ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
        '5': ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
        ':': ["000", "010", "010", "000", "010", "010", "000"],
    }
    text = "00:45"
    # Build pixel grid
    rows = [""] * 7
    for ch in text:
        g = FONT[ch]
        for r in range(7):
            rows[r] += g[r] + "0"
    gw, gh = len(rows[0]), 7

    def px(u, v, x, y):
        # Map u in [0.10..0.90], v in [0.22..0.78] (Blender v=0 bottom, v=1 top)
        if 0.10 <= u <= 0.90 and 0.22 <= v <= 0.78:
            cu = int((u - 0.10) / 0.80 * gw)
            cv = int((1.0 - (v - 0.22) / 0.56) * gh)
            cu = max(0, min(gw - 1, cu))
            cv = max(0, min(gh - 1, cv))
            if rows[cv][cu] == "1":
                return (1.0, 0.58, 0.18)  # Warm #FF9233 LED glow!
        # Subtle dark glass bezel
        if u < 0.05 or u > 0.95 or v < 0.08 or v > 0.92:
            return (0.04, 0.06, 0.10)
        return (0.02, 0.04, 0.08)

    return make_tex_mat("AlarmFace0045", 128, 64, px, roughness=0.18, emit_str=2.8)


def export_glb(filename):
    # Ground flush at Z=0
    bpy.context.view_layer.update()
    deps = bpy.context.evaluated_depsgraph_get()
    min_z = 999.0
    for o in bpy.context.scene.objects:
        if o.type == "MESH":
            eo = o.evaluated_get(deps)
            me = eo.to_mesh()
            for v in me.vertices:
                min_z = min(min_z, (eo.matrix_world @ v.co).z)
            eo.to_mesh_clear()
    if abs(min_z) > 1e-4:
        for o in bpy.context.scene.objects:
            if o.parent is None:
                o.location.z -= min_z
    path = OUT_DIR / filename
    bpy.ops.export_scene.gltf(filepath=str(path), export_format="GLB", export_apply=True, export_yup=True, export_materials="EXPORT")
    print(f"BUILT {filename:26s} {path.stat().st_size / 1024:6.1f} KB")


# ---------------------------------------------------------------------------
# 1. hero_bedroom_1am.glb — Sculpted Taiwanese Midnight Bedroom + 00:45 Clock + Rain Boots
# ---------------------------------------------------------------------------
def build_bedroom_1am():
    reset_scene()
    m_wood = mat_walnut()
    m_sheet = make_mat("CreamSheet", (0.91, 0.89, 0.84), roughness=0.88)
    m_quilt = make_mat("IndigoQuilt", (0.11, 0.19, 0.32), roughness=0.86)
    m_pillow = make_mat("PillowCream", (0.94, 0.92, 0.86), roughness=0.88)
    m_clock_body = make_mat("ClockBody", (0.07, 0.09, 0.13), roughness=0.35, metallic=0.35)
    m_clock_face = mat_alarm_face()
    m_lamp_shade = make_mat("BedLampShade", (0.95, 0.84, 0.64), roughness=0.65, emission=(1.0, 0.64, 0.25), emit_str=1.6)
    m_brass = make_mat("BrassLamp", (0.82, 0.64, 0.34), roughness=0.28, metallic=0.88)
    m_boot = make_mat("WetRainBoot", (0.06, 0.12, 0.19), roughness=0.16, clearcoat=0.85)
    m_sole = make_mat("BootSole", (0.34, 0.25, 0.14), roughness=0.72)
    m_mat = make_mat("DoorMat", (0.20, 0.17, 0.14), roughness=0.92)

    # Walnut bedframe + slatted headboard + legs
    bpy.ops.mesh.primitive_cube_add(size=1, location=(-0.25, 0, 0.28))
    fr = bpy.context.active_object; fr.scale = (1.76, 1.32, 0.18); add_bevel(fr, 0.015, 2); box_uv(fr); fr.data.materials.append(m_wood)
    for lx in (-1.06, 0.56):
        for ly in (-0.58, 0.58):
            bpy.ops.mesh.primitive_cube_add(size=1, location=(lx, ly, 0.11))
            lg = bpy.context.active_object; lg.scale = (0.09, 0.09, 0.22); add_bevel(lg, 0.01, 2); lg.data.materials.append(m_wood)
    bpy.ops.mesh.primitive_cube_add(size=1, location=(-1.10, 0, 0.66))
    hb = bpy.context.active_object; hb.scale = (0.10, 1.36, 0.92); add_bevel(hb, 0.018, 2); box_uv(hb); hb.data.materials.append(m_wood)

    # Soft mattress
    bpy.ops.mesh.primitive_cube_add(size=1, location=(-0.24, 0, 0.46))
    mt = bpy.context.active_object; mt.scale = (1.66, 1.24, 0.20); add_bevel(mt, 0.045, 3); smooth_shade(mt); mt.data.materials.append(m_sheet)

    # Sculpted rumpled indigo quilt pulled back slightly (just woke up at 00:45!)
    bm_q = bmesh.new()
    rows, cols = 12, 10
    grid = []
    for r in range(rows):
        u = r / (rows - 1)  # x from -0.58 to +0.62
        x = -0.58 + u * 1.22
        row = []
        for c in range(cols):
            v = c / (cols - 1)  # y from -0.66 to +0.66
            y = -0.66 + v * 1.32
            # Drape over mattress sides, gentle rumpled folds where sleeper just climbed out
            side_drop = max(0.0, abs(y) - 0.58) * 1.65
            end_drop = max(0.0, x - 0.54) * 1.50
            rumple = 0.045 * math.sin(u * 8.5 + v * 4.0) * math.sin(u * math.pi) * (1.0 - min(1.0, side_drop * 3.0))
            fold_edge = 0.065 * math.exp(-((u - 0.08) * 9.0) ** 2) * (1.0 - min(1.0, side_drop * 3.0))
            z = 0.585 + rumple + fold_edge - side_drop - end_drop
            row.append(bm_q.verts.new((x, y, z)))
        grid.append(row)
    for r in range(rows - 1):
        for c in range(cols - 1):
            bm_q.faces.new((grid[r][c], grid[r][c + 1], grid[r + 1][c + 1], grid[r + 1][c])).smooth = True
    bmesh.ops.recalc_face_normals(bm_q, faces=bm_q.faces)
    me_q = bpy.data.meshes.new("RumpledQuilt"); bm_q.to_mesh(me_q); bm_q.free()
    quilt = bpy.data.objects.new("RumpledQuilt", me_q); bpy.context.collection.objects.link(quilt)
    quilt.data.materials.append(m_quilt)
    quilt.modifiers.new("Solidify", type="SOLIDIFY").thickness = 0.028
    smooth_shade(quilt, 1)

    # Plump sculpted pillows resting against headboard
    for py in (-0.30, 0.30):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=18, ring_count=12, radius=0.22, location=(-0.84, py, 0.63))
        pl = bpy.context.active_object; pl.scale = (0.72, 1.15, 0.42); pl.rotation_euler = (0, 0.24, 0.06 if py > 0 else -0.05)
        smooth_shade(pl, 1); pl.data.materials.append(m_pillow)

    # Nightstand with drawers + brass knobs
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0.98, -0.32, 0.31))
    ns = bpy.context.active_object; ns.scale = (0.54, 0.48, 0.56); add_bevel(ns, 0.015, 2); box_uv(ns); ns.data.materials.append(m_wood)
    for dz in (0.19, 0.43):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=6, radius=0.018, location=(0.98, -0.57, dz))
        bpy.context.active_object.data.materials.append(m_brass)

    # Glowing 00:45 Digital Alarm Clock angled toward camera (-Y)
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0.90, -0.38, 0.66))
    cb = bpy.context.active_object; cb.scale = (0.24, 0.11, 0.13); cb.rotation_euler = (0, 0, -0.18)
    add_bevel(cb, 0.014, 2); cb.data.materials.append(m_clock_body)

    bpy.ops.mesh.primitive_plane_add(size=1, location=(0.89, -0.438, 0.66))
    cf = bpy.context.active_object; cf.scale = (0.21, 0.10, 1.0); cf.rotation_euler = (math.pi / 2, 0, -0.18)
    cf.data.materials.append(m_clock_face)

    # Warm bedside table lamp casting low amber bedroom light
    bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.055, depth=0.03, location=(1.12, -0.22, 0.605))
    bpy.context.active_object.data.materials.append(m_brass)
    bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.012, depth=0.22, location=(1.12, -0.22, 0.72))
    bpy.context.active_object.data.materials.append(m_brass)
    bpy.ops.mesh.primitive_cone_add(vertices=20, radius1=0.11, radius2=0.065, depth=0.16, location=(1.12, -0.22, 0.87))
    sh = bpy.context.active_object; smooth_shade(sh); sh.data.materials.append(m_lamp_shade)

    # Doorway mat + Pair of sculpted glossy Keelung rubber rain boots ready to step into!
    bpy.ops.mesh.primitive_cube_add(size=1, location=(1.42, 0.28, 0.012))
    dm = bpy.context.active_object; dm.scale = (0.64, 0.44, 0.024); add_bevel(dm, 0.008, 2); dm.data.materials.append(m_mat)

    for bx, by, rotz in [(1.28, 0.28, 0.14), (1.54, 0.24, -0.18)]:
        bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.068, depth=0.38, location=(bx, by, 0.23))
        shaft = bpy.context.active_object; shaft.rotation_euler = (0, 0, rotz); smooth_shade(shaft, 1); shaft.data.materials.append(m_boot)
        bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=10, radius=0.072, location=(bx + math.sin(rotz) * 0.07, by - math.cos(rotz) * 0.07, 0.07))
        toe = bpy.context.active_object; toe.scale = (0.85, 1.55, 0.68); toe.rotation_euler = (0, 0, rotz); smooth_shade(toe, 1); toe.data.materials.append(m_boot)
        bpy.ops.mesh.primitive_cube_add(size=1, location=(bx + math.sin(rotz) * 0.04, by - math.cos(rotz) * 0.04, 0.028))
        sl = bpy.context.active_object; sl.scale = (0.125, 0.26, 0.024); sl.rotation_euler = (0, 0, rotz); add_bevel(sl, 0.008, 2); sl.data.materials.append(m_sole)

    export_glb("hero_bedroom_1am.glb")


# ---------------------------------------------------------------------------
# 2. hero_mkt_metro.glb — Taipei/Taichung Electronic Auction Hall Miniature
# ---------------------------------------------------------------------------
def build_mkt_metro():
    reset_scene()
    m_concrete = make_mat("ModernConcrete", (0.14, 0.20, 0.30), roughness=0.76)
    m_glass = make_mat("BlueGlass", (0.10, 0.28, 0.48), roughness=0.14, metallic=0.25, clearcoat=0.95)
    m_frame = make_mat("SteelFrame", (0.24, 0.30, 0.40), roughness=0.32, metallic=0.82)
    m_clock = make_mat("ElecClock", (0.22, 0.74, 0.97), roughness=0.12, emission=(0.22, 0.74, 0.97), emit_str=2.6)

    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 0.68))
    body = bpy.context.active_object; body.scale = (1.28, 0.90, 1.36); add_bevel(body, 0.02, 2); body.data.materials.append(m_concrete)
    # Recessed blue glass curtain wall bays
    for gx in (-0.36, 0.0, 0.36):
        bpy.ops.mesh.primitive_cube_add(size=1, location=(gx, -0.445, 0.54))
        gl = bpy.context.active_object; gl.scale = (0.28, 0.04, 0.78); gl.data.materials.append(m_glass)
    # Rooftop mechanical louver + electronic clock facade
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 1.44))
    roof = bpy.context.active_object; roof.scale = (1.36, 0.98, 0.14); add_bevel(roof, 0.015, 2); roof.data.materials.append(m_frame)

    bpy.ops.mesh.primitive_cylinder_add(vertices=28, radius=0.28, depth=0.08, location=(0, -0.47, 1.06))
    bezel = bpy.context.active_object; bezel.rotation_euler = (math.pi / 2, 0, 0); smooth_shade(bezel); bezel.data.materials.append(m_frame)
    bpy.ops.mesh.primitive_cylinder_add(vertices=28, radius=0.23, depth=0.05, location=(0, -0.495, 1.06))
    dial = bpy.context.active_object; dial.rotation_euler = (math.pi / 2, 0, 0); smooth_shade(dial); dial.data.materials.append(m_clock)

    export_glb("hero_mkt_metro.glb")


# ---------------------------------------------------------------------------
# 3. hero_mkt_port.glb — Donggang / Xingang Public Harbor Dome Pavilion
# ---------------------------------------------------------------------------
def build_mkt_port():
    reset_scene()
    m_wall = make_mat("HarborWall", (0.16, 0.28, 0.42), roughness=0.78)
    m_dome = make_mat("HarborDome", (0.20, 0.42, 0.62), roughness=0.36, metallic=0.45)
    m_trim = make_mat("CreamTrim", (0.92, 0.90, 0.84), roughness=0.72)
    m_bay = make_mat("BayGlow", (0.35, 0.75, 0.96), roughness=0.25, emission=(0.25, 0.65, 0.92), emit_str=1.2)

    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 0.66))
    b = bpy.context.active_object; b.scale = (1.36, 0.94, 1.32); add_bevel(b, 0.02, 2); b.data.materials.append(m_wall)
    # 3 open harbor loading bays
    for bx in (-0.38, 0.0, 0.38):
        bpy.ops.mesh.primitive_cube_add(size=1, location=(bx, -0.46, 0.34))
        bpy.context.active_object.scale = (0.28, 0.05, 0.56); bpy.context.active_object.data.materials.append(m_bay)
    # Sculpted curved harbor pavilion roof dome + ribs
    bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=0.52, depth=1.38, location=(0, 0, 1.32))
    dm = bpy.context.active_object; dm.rotation_euler = (0, math.pi / 2, 0); dm.scale = (0.55, 0.96, 1.0)
    smooth_shade(dm); dm.data.materials.append(m_dome)
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 1.32))
    eave = bpy.context.active_object; eave.scale = (1.46, 1.08, 0.08); add_bevel(eave, 0.012, 2); eave.data.materials.append(m_trim)

    export_glb("hero_mkt_port.glb")


# ---------------------------------------------------------------------------
# 4. hero_mkt_keelung.glb — Keelung Private Red-Brick Arched Shophouse (Hero!)
# ---------------------------------------------------------------------------
def build_mkt_keelung():
    reset_scene()
    m_brick = mat_brick_mini()
    m_stone = make_mat("DarkStone", (0.14, 0.18, 0.24), roughness=0.84)
    m_roof = make_mat("TileRoof", (0.48, 0.22, 0.16), roughness=0.72)
    m_glow = make_mat("HalogenArcade", (1.0, 0.62, 0.22), roughness=0.20, emission=(1.0, 0.56, 0.16), emit_str=2.6)
    m_wood = mat_walnut()

    # Main 2-story Keelung shophouse massing
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0.06, 1.12))
    body = bpy.context.active_object; body.scale = (1.36, 0.86, 2.24); add_bevel(body, 0.018, 2); box_uv(body, 0.9); body.data.materials.append(m_brick)

    # Warm glowing ground-floor arcade interior recess
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, -0.34, 0.46))
    rec = bpy.context.active_object; rec.scale = (1.16, 0.16, 0.84); rec.data.materials.append(m_glow)

    # 4 Front red-brick arcade columns with stone bases framing 3 arches
    for px in (-0.60, -0.20, 0.20, 0.60):
        bpy.ops.mesh.primitive_cube_add(size=1, location=(px, -0.44, 0.12))
        sb = bpy.context.active_object; sb.scale = (0.16, 0.16, 0.24); add_bevel(sb, 0.01, 2); sb.data.materials.append(m_stone)
        bpy.ops.mesh.primitive_cube_add(size=1, location=(px, -0.44, 0.62))
        col = bpy.context.active_object; col.scale = (0.13, 0.13, 0.82); add_bevel(col, 0.008, 2); box_uv(col, 1.2); col.data.materials.append(m_brick)

    # Arcade entablature beam + 2nd-floor timber shutter windows + pitched gable roof
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, -0.44, 1.06))
    beam = bpy.context.active_object; beam.scale = (1.40, 0.20, 0.16); add_bevel(beam, 0.012, 2); box_uv(beam, 1.0); beam.data.materials.append(m_brick)
    for wx in (-0.36, 0.0, 0.36):
        bpy.ops.mesh.primitive_cube_add(size=1, location=(wx, -0.38, 1.62))
        win = bpy.context.active_object; win.scale = (0.24, 0.06, 0.44); add_bevel(win, 0.008, 2); win.data.materials.append(m_wood)

    # Sculpted pitched terracotta roof
    bm_r = bmesh.new()
    w, d, z0, zh = 0.76, 0.56, 2.22, 2.74
    v0 = bm_r.verts.new((-w, -d, z0)); v1 = bm_r.verts.new((w, -d, z0))
    v2 = bm_r.verts.new((w,  d, z0)); v3 = bm_r.verts.new((-w, d, z0))
    vr0 = bm_r.verts.new((-w, 0, zh)); vr1 = bm_r.verts.new((w, 0, zh))
    for f in [(v0, v1, vr1, vr0), (v2, v3, vr0, vr1), (v3, v0, vr0), (v1, v2, vr1), (v3, v2, v1, v0)]:
        bm_r.faces.new(f)
    bmesh.ops.recalc_face_normals(bm_r, faces=bm_r.faces)
    me_r = bpy.data.meshes.new("GableRoof"); bm_r.to_mesh(me_r); bm_r.free()
    rf = bpy.data.objects.new("GableRoof", me_r); bpy.context.collection.objects.link(rf)
    rf.data.materials.append(m_roof); add_bevel(rf, 0.015, 2)

    export_glb("hero_mkt_keelung.glb")


# ---------------------------------------------------------------------------
# 5. hero_sushi_counter.glb — Hinoki Sushi Counter + Yanagiba Sashimi Knife + Plate
# ---------------------------------------------------------------------------
def build_sushi_counter():
    reset_scene()
    m_hinoki = mat_hinoki()
    m_dark = make_mat("CounterBase", (0.10, 0.14, 0.21), roughness=0.80)
    m_steel = make_mat("YanagibaSteel", (0.86, 0.89, 0.94), roughness=0.10, metallic=0.96)
    m_handle = make_mat("KnifeHandle", (0.58, 0.40, 0.22), roughness=0.62)
    m_ceramic = make_mat("IndigoCeramic", (0.12, 0.22, 0.36), roughness=0.22, clearcoat=0.85)
    m_fish = make_mat("FreshSashimi", (0.90, 0.42, 0.34), roughness=0.18, clearcoat=0.78)

    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 0.36))
    base = bpy.context.active_object; base.scale = (0.94, 0.44, 0.72); add_bevel(base, 0.012, 2); base.data.materials.append(m_dark)
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 0.76))
    top = bpy.context.active_object; top.scale = (1.06, 0.56, 0.08); add_bevel(top, 0.014, 2); box_uv(top, 1.2); top.data.materials.append(m_hinoki)

    # Hinoki cutting board (manaita)
    bpy.ops.mesh.primitive_cube_add(size=1, location=(-0.12, 0.02, 0.825))
    cb = bpy.context.active_object; cb.scale = (0.48, 0.26, 0.045); add_bevel(cb, 0.008, 2); box_uv(cb, 1.5); cb.data.materials.append(m_hinoki)

    # Gleaming Yanagiba sashimi knife resting diagonally across cutting board
    bpy.ops.mesh.primitive_cube_add(size=1, location=(-0.06, -0.02, 0.855))
    blade = bpy.context.active_object; blade.scale = (0.36, 0.036, 0.006); blade.rotation_euler = (0, 0, 0.22); blade.data.materials.append(m_steel)
    bpy.ops.mesh.primitive_cylinder_add(vertices=10, radius=0.016, depth=0.14, location=(-0.29, -0.07, 0.86))
    hdl = bpy.context.active_object; hdl.rotation_euler = (0, math.pi / 2, 0.22); hdl.data.materials.append(m_handle)

    # Glazed indigo ceramic sashimi plate + 3 fresh fish slices
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0.28, -0.02, 0.818))
    pl = bpy.context.active_object; pl.scale = (0.24, 0.16, 0.024); add_bevel(pl, 0.008, 2); pl.data.materials.append(m_ceramic)
    for sx in (0.22, 0.28, 0.34):
        bpy.ops.mesh.primitive_cube_add(size=1, location=(sx, -0.02, 0.842))
        sl = bpy.context.active_object; sl.scale = (0.042, 0.085, 0.018); sl.rotation_euler = (0, 0.25, 0.12); add_bevel(sl, 0.005, 2); sl.data.materials.append(m_fish)

    export_glb("hero_sushi_counter.glb")


if __name__ == "__main__":
    build_bedroom_1am()
    build_mkt_metro()
    build_mkt_port()
    build_mkt_keelung()
    build_sushi_counter()
    print("ALL_P1_PROPS_BUILT")
