"""Build real-photo cinematic WebP textures from T7 scouting photos for 《樂天，女孩》."""
import math
import pathlib
import numpy as np
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageOps

T7 = pathlib.Path('/Volumes/T7 ＢＬＵＥ/03_專案素材歸檔/樂天女孩')
ROOT = pathlib.Path(__file__).resolve().parent.parent
ASSETS = ROOT / 'deck' / 'assets'
DOCS = ROOT / 'docs'

SRC_ARENA = T7 / '球場' / 'DSC09155.JPG'
SRC_CCTV = T7 / '球場' / 'DSC09187.JPG'
SRC_CORRIDOR = T7 / '球場' / 'DSC09191.JPG'
SRC_STUDIO = T7 / '家景樂天女孩' / 'DSC09235.JPG'


def cover_resize(img: Image.Image, tw: int, th: int, cx: float = 0.5, cy: float = 0.5) -> Image.Image:
    im = ImageOps.exif_transpose(img).convert('RGB')
    w, h = im.size
    scale = max(tw / w, th / h)
    nw, nh = int(round(w * scale)), int(round(h * scale))
    im = im.resize((nw, nh), Image.Resampling.LANCZOS)
    x0 = int(round((nw - tw) * cx))
    y0 = int(round((nh - th) * cy))
    return im.crop((x0, y0, x0 + tw, y0 + th))


def add_grain_vignette(arr: np.ndarray, grain_std: float = 3.8, vig_strength: float = 0.45, seed: int = 23) -> np.ndarray:
    h, w, _ = arr.shape
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    nx, ny = xx / w, yy / h
    vig = 1.0 - vig_strength * np.clip(np.hypot((nx - 0.5) * 1.2, (ny - 0.5) * 1.2) - 0.28, 0.0, 1.0)
    rng = np.random.default_rng(seed)
    noise = rng.normal(0.0, grain_std, size=(h, w, 1)).astype(np.float32)
    return np.clip(arr * vig[..., None] + noise, 0, 255)


def noir_grade(im: Image.Image, contrast: float = 1.28, color: float = 0.78, bright: float = 0.68,
               tint=(1.04, 0.96, 1.06), halation: float = 0.18) -> np.ndarray:
    im = ImageEnhance.Contrast(im).enhance(contrast)
    im = ImageEnhance.Color(im).enhance(color)
    im = ImageEnhance.Brightness(im).enhance(bright)
    arr = np.array(im, dtype=np.float32)
    # 1/8 Black Pro-Mist subtle highlight halation
    if halation > 0:
        blur = np.array(im.filter(ImageFilter.GaussianBlur(radius=14)), dtype=np.float32)
        hi = np.clip((blur - 135.0) / 120.0, 0.0, 1.0)
        arr = arr + blur * hi * halation
    arr[:, :, 0] *= tint[0]
    arr[:, :, 1] *= tint[1]
    arr[:, :, 2] *= tint[2]
    # Lift crushed shadows slightly with cool noir floor
    arr = arr * 0.94 + np.array([5.0, 4.5, 7.5], dtype=np.float32)
    return np.clip(arr, 0, 255)


def build_keyart():
    """1920x1080 real-photo dark cinema poster based on DSC09155 Taipei Gym bleachers."""
    W, H = 1920, 1080
    base = cover_resize(Image.open(SRC_ARENA), W, H, cx=0.52, cy=0.55)
    arr = noir_grade(base, contrast=1.35, color=0.88, bright=0.56, tint=(1.12, 0.88, 0.86), halation=0.26)

    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    nx, ny = xx / W, yy / H

    # Deepen left side cleanly for crisp serif title legibility + cool cyan PT4C edge on upper-right
    left_mask = np.clip((0.52 - nx) / 0.52, 0.0, 1.0)
    arr *= (1.0 - 0.74 * (left_mask ** 1.35))[..., None]

    d_cyan = np.hypot((nx - 0.86) * 1.5, (ny - 0.18) * 1.8)
    cyan = np.exp(-d_cyan * d_cyan * 5.0)
    arr[:, :, 0] += cyan * 14.0
    arr[:, :, 1] += cyan * 48.0
    arr[:, :, 2] += cyan * 64.0

    # Glowing circular vanity ring light (1/8 Black Pro-Mist halation) at (0.70, 0.49)
    cx, cy = W * 0.70, H * 0.49
    dist = np.hypot(xx - cx, yy - cy)
    ring_r = 250.0
    ring_core = np.exp(-((dist - ring_r) / 7.0) ** 2)
    ring_halo = np.exp(-((dist - ring_r) / 46.0) ** 2) * 0.45
    ring_wide = np.exp(-((dist - ring_r) / 145.0) ** 2) * 0.18

    arr[:, :, 0] += ring_core * 255.0 + ring_halo * 225.0 + ring_wide * 135.0
    arr[:, :, 1] += ring_core * 225.0 + ring_halo * 145.0 + ring_wide * 52.0
    arr[:, :, 2] += ring_core * 175.0 + ring_halo * 95.0 + ring_wide * 38.0

    for i in range(18):
        ang = (i / 18.0) * math.tau
        bx = cx + math.cos(ang) * ring_r
        by = cy + math.sin(ang) * ring_r
        bd = np.hypot(xx - bx, yy - by)
        bulb = np.exp(-(bd / 10.5) ** 2)
        bulb_h = np.exp(-(bd / 30.0) ** 2) * 0.35
        arr[:, :, 0] += bulb * 175.0 + bulb_h * 85.0
        arr[:, :, 1] += bulb * 150.0 + bulb_h * 58.0
        arr[:, :, 2] += bulb * 105.0 + bulb_h * 30.0

    img = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), 'RGB')

    # Composite ominous 2m black-windbreaker mascot silhouette + tilted mask + red REC pinpoint
    sil = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    sd = ImageDraw.Draw(sil)
    torso = [
        (int(cx - 210), H), (int(cx - 185), int(cy + 145)),
        (int(cx - 130), int(cy + 75)), (int(cx + 135), int(cy + 68)),
        (int(cx + 195), int(cy + 145)), (int(cx + 225), H),
    ]
    sd.polygon(torso, fill=(6, 5, 8, 248))

    head_layer = Image.new('RGBA', (520, 520), (0, 0, 0, 0))
    hd = ImageDraw.Draw(head_layer)
    hd.ellipse([96, 112, 424, 418], fill=(8, 7, 11, 250))
    hd.ellipse([76, 76, 184, 184], fill=(8, 7, 11, 250))
    hd.ellipse([336, 76, 444, 184], fill=(8, 7, 11, 250))
    hd.arc([98, 114, 422, 416], start=295, end=385, fill=(225, 165, 115, 130), width=4)
    hd.arc([160, 236, 360, 354], start=15, end=165, fill=(170, 48, 38, 165), width=5)
    hd.ellipse([246, 305, 256, 315], fill=(245, 45, 34, 235))
    hd.line([(215, 294), (236, 289)], fill=(195, 230, 248, 125), width=2)
    hd.line([(284, 289), (305, 294)], fill=(195, 230, 248, 125), width=2)
    sil.alpha_composite(head_layer.rotate(-12, resample=Image.Resampling.BICUBIC), (int(cx - 260), int(cy - 275)))
    img = Image.alpha_composite(img.convert('RGBA'), sil.filter(ImageFilter.GaussianBlur(radius=1.1))).convert('RGB')

    # Subtle 1.50:1 viewfinder corner ticks
    ov = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    od = ImageDraw.Draw(ov)
    fx0, fy0, fx1, fy1, tk = 240, 120, 1680, 960, 28
    lc = (232, 201, 138, 105)
    for (x, y, dx, dy) in [(fx0, fy0, tk, tk), (fx1, fy0, -tk, tk), (fx0, fy1, tk, -tk), (fx1, fy1, -tk, -tk)]:
        od.line([(x, y), (x + dx, y)], fill=lc, width=2)
        od.line([(x, y), (x, y + dy)], fill=lc, width=2)
    img = Image.alpha_composite(img.convert('RGBA'), ov).convert('RGB')

    final_arr = add_grain_vignette(np.array(img, dtype=np.float32), grain_std=4.0, vig_strength=0.42, seed=23)
    out = Image.fromarray(final_arr.astype(np.uint8), 'RGB')
    out.save(ASSETS / 'keyart.webp', 'WEBP', quality=88)
    # Also refresh docs/og.jpg (1200x630)
    og = cover_resize(out, 1200, 630, cx=0.55, cy=0.5)
    og.save(DOCS / 'og.jpg', 'JPEG', quality=88)
    print('keyart.webp', (ASSETS / 'keyart.webp').stat().st_size, 'og.jpg', (DOCS / 'og.jpg').stat().st_size)


def build_scout_textures():
    """Real scouting photo textures for 3D scene walls/screens."""
    # 1. Arena bleacher lightbox (DSC09155)
    a = cover_resize(Image.open(SRC_ARENA), 1280, 720, cx=0.5, cy=0.55)
    a_arr = add_grain_vignette(noir_grade(a, contrast=1.32, color=0.92, bright=0.66, tint=(1.1, 0.90, 0.85), halation=0.22), 3.2, 0.48, 11)
    Image.fromarray(a_arr.astype(np.uint8)).save(ASSETS / 'scout_arena.webp', 'WEBP', quality=84)

    # 2. 2F red-door corridor (DSC09191) — cold cyan PT4C thriller look + 1.50:1 guide lines
    c = cover_resize(Image.open(SRC_CORRIDOR), 1280, 720, cx=0.5, cy=0.5)
    c_arr = add_grain_vignette(noir_grade(c, contrast=1.38, color=0.65, bright=0.62, tint=(0.86, 1.02, 1.14), halation=0.20), 3.6, 0.52, 19)
    c_im = Image.fromarray(c_arr.astype(np.uint8)).convert('RGBA')
    ov = Image.new('RGBA', (1280, 720), (0, 0, 0, 0))
    od = ImageDraw.Draw(ov)
    # 1.50:1 side crop pillars + hairline frame marks
    od.rectangle([0, 0, 100, 720], fill=(0, 0, 0, 155))
    od.rectangle([1180, 0, 1280, 720], fill=(0, 0, 0, 155))
    od.rectangle([100, 2, 1180, 718], outline=(232, 201, 138, 140), width=2)
    # Center crosshair
    od.line([(624, 360), (656, 360)], fill=(232, 201, 138, 120), width=2)
    od.line([(640, 344), (640, 376)], fill=(232, 201, 138, 120), width=2)
    Image.alpha_composite(c_im, ov).convert('RGB').save(ASSETS / 'scout_corridor.webp', 'WEBP', quality=84)

    # 3. Fangjingmu Studio (DSC09235) — moody warm Day 2 reference
    s = cover_resize(Image.open(SRC_STUDIO), 1024, 576, cx=0.5, cy=0.52)
    s_arr = add_grain_vignette(noir_grade(s, contrast=1.24, color=0.82, bright=0.72, tint=(1.08, 0.96, 0.88), halation=0.16), 3.0, 0.42, 31)
    Image.fromarray(s_arr.astype(np.uint8)).save(ASSETS / 'scout_studio.webp', 'WEBP', quality=84)

    # 4. Real Taipei Gym CCTV Monitor Wall (DSC09187) + CRT scanlines + VIDEO LOSS glow
    m = cover_resize(Image.open(SRC_CCTV), 1280, 720, cx=0.52, cy=0.54)
    m_arr = noir_grade(m, contrast=1.35, color=0.85, bright=0.92, tint=(0.90, 1.04, 1.12), halation=0.14)
    # Subtle horizontal CRT scanlines
    m_arr[::3, :, :] *= 0.86
    m_arr = add_grain_vignette(m_arr, 3.5, 0.35, 41)
    m_im = Image.fromarray(m_arr.astype(np.uint8)).convert('RGBA')
    mov = Image.new('RGBA', (1280, 720), (0, 0, 0, 0))
    md = ImageDraw.Draw(mov)
    # Crimson warning border around bottom-right VIDEO LOSS channel
    md.rectangle([820, 440, 1230, 680], outline=(235, 52, 42, 210), width=4)
    md.ellipse([48, 38, 66, 56], fill=(240, 45, 36, 235))
    Image.alpha_composite(m_im, mov).convert('RGB').save(ASSETS / 'cctv_wall.webp', 'WEBP', quality=85)

    for k in ['scout_arena', 'scout_corridor', 'scout_studio', 'cctv_wall']:
        print(f'{k}.webp', (ASSETS / f'{k}.webp').stat().st_size)


def build_honeycomb_photo():
    """Authentic 4x6 stealth print: real Taipei Gym corridor/bleachers shot through black hexagonal mascot mouth mesh."""
    W, H = 960, 640
    bg = cover_resize(Image.open(SRC_CORRIDOR), W, H, cx=0.48, cy=0.52)
    arr = noir_grade(bg, contrast=1.34, color=0.72, bright=0.78, tint=(1.02, 0.96, 0.94), halation=0.22)

    # Heavy black hexagonal honeycomb mesh overlay + dark interior mask rim vignette
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    nx, ny = (xx / W - 0.5) * 2.0, (yy / H - 0.5) * 2.0
    rad = np.hypot(nx * 0.95, ny * 1.18)

    # Hexagonal lattice (scaled realistically like close-up breathable mesh fabric)
    s = 26.0
    u = xx / s
    v = yy / (s * 0.8660254)
    # Distance to hex cell centers
    a = np.abs(((u + 0.5 * np.floor(v)) % 1.0) - 0.5)
    b = np.abs((v % 1.0) - 0.5)
    d_hex = np.maximum(a * 1.15, b * 0.866 + a * 0.5)
    # Thick soft black mesh threads between holes (stronger near edges, slightly out of focus in center)
    mesh_solid = np.clip((d_hex - 0.34) / 0.12, 0.0, 1.0)
    edge_weight = 0.55 + 0.45 * np.clip(rad, 0.0, 1.0)
    arr *= (1.0 - mesh_solid * edge_weight * 0.86)[..., None]

    # Deep mouth-opening oval vignette
    rim = np.clip((rad - 0.55) / 0.55, 0.0, 1.0)
    arr *= (1.0 - rim * 0.88)[..., None]

    # Slight coffee-stain / physical print warmth + paper grain
    arr = add_grain_vignette(arr, 4.5, 0.25, 53)
    inner = Image.fromarray(arr.astype(np.uint8), 'RGB')

    # Mount on authentic 4x6 slightly warm off-white photo paper with border
    paper = Image.new('RGB', (W, H), (232, 224, 210))
    border = 34
    inner_fit = inner.resize((W - border * 2, H - border * 2), Image.Resampling.LANCZOS)
    paper.paste(inner_fit, (border, border))
    # Subtle dried coffee splash tint on bottom-right corner of the 4x6 border
    p_arr = np.array(paper, dtype=np.float32)
    d_cof = np.hypot((xx - W * 0.84) / 140.0, (yy - H * 0.82) / 110.0)
    cof = np.exp(-d_cof * d_cof * 1.6) * 0.42
    p_arr[:, :, 0] *= (1.0 - cof * 0.35)
    p_arr[:, :, 1] *= (1.0 - cof * 0.58)
    p_arr[:, :, 2] *= (1.0 - cof * 0.78)
    Image.fromarray(np.clip(p_arr, 0, 255).astype(np.uint8)).save(ASSETS / 'photo_honeycomb.webp', 'WEBP', quality=86)
    print('photo_honeycomb.webp', (ASSETS / 'photo_honeycomb.webp').stat().st_size)


def build_mirror_reflection():
    """1024x1024 S17 circular vanity mirror glass reflection: fogged glass, warm ring reflection, Coco + looming mascot behind."""
    S = 1024
    yy, xx = np.mgrid[0:S, 0:S].astype(np.float32)
    nx = (xx / S - 0.5) * 2.0
    ny = (yy / S - 0.5) * 2.0
    rad = np.hypot(nx, ny)

    # Dark dressing-room glass base (subtle blue-charcoal silvered mirror depth)
    r = np.full((S, S), 14.0, dtype=np.float32)
    g = np.full((S, S), 15.0, dtype=np.float32)
    b = np.full((S, S), 20.0, dtype=np.float32)

    # Faint reflected room corridor glow + warm perimeter light from the ring bulbs
    rim_glow = np.exp(-((rad - 0.88) / 0.14) ** 2) * 0.55
    r += rim_glow * 210.0
    g += rim_glow * 168.0
    b += rim_glow * 115.0

    # Faint cool-white MC strip reflection along the lower glass edge
    mc_glow = np.exp(-((ny - 0.68) / 0.18) ** 2) * np.exp(-((nx) / 0.55) ** 2) * 0.25
    r += mc_glow * 90.0
    g += mc_glow * 165.0
    b += mc_glow * 205.0

    # Condensation / glass smudges & diagonal specular sheen
    sheen = np.exp(-((nx * 0.7 + ny * 0.7 - 0.15) / 0.28) ** 2) * 22.0
    r += sheen * 0.9
    g += sheen * 0.95
    b += sheen * 1.05

    img = Image.fromarray(np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype(np.uint8), 'RGB').convert('RGBA')

    # Draw reflected silhouettes:
    # 1) Towering hooded mascot looming behind center-right (tilted 13 deg, huge grinning mask, fogged eyeglass glints & red dot)
    layer = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    # Huge black windbreaker shoulders filling upper-right background of mirror
    d.polygon([(340, 1024), (370, 580), (455, 480), (770, 470), (860, 585), (900, 1024)], fill=(5, 4, 7, 235))
    # Tilted giant rigid mascot head
    mh = Image.new('RGBA', (460, 460), (0, 0, 0, 0))
    mhd = ImageDraw.Draw(mh)
    mhd.ellipse([70, 90, 390, 390], fill=(22, 19, 22, 240), outline=(145, 118, 92, 130), width=4)
    mhd.ellipse([52, 54, 150, 152], fill=(26, 16, 16, 240))
    mhd.ellipse([310, 54, 408, 152], fill=(26, 16, 16, 240))
    # Eerie grinning mouth opening in mirror reflection
    mhd.pieslice([135, 195, 325, 340], start=10, end=170, fill=(4, 4, 6, 250))
    # Fogged eyeglass gleam & red dot inside dark mouth mesh
    mhd.ellipse([222, 266, 236, 280], fill=(255, 46, 36, 245))
    mhd.line([(182, 252), (212, 246)], fill=(190, 235, 250, 160), width=3)
    mhd.line([(248, 246), (278, 252)], fill=(190, 235, 250, 160), width=3)
    layer.alpha_composite(mh.rotate(-13, resample=Image.Resampling.BICUBIC), (385, 145))

    # 2) Coco seated in foreground lower-left, rim-lit by vanity ring bulbs
    d.ellipse([205, 520, 375, 705], fill=(24, 18, 20, 245), outline=(235, 185, 135, 135), width=3)
    d.polygon([(140, 1024), (175, 750), (245, 690), (345, 690), (415, 760), (445, 1024)], fill=(20, 15, 18, 248))

    img = Image.alpha_composite(img, layer.filter(ImageFilter.GaussianBlur(radius=1.6))).convert('RGB')
    arr = add_grain_vignette(np.array(img, dtype=np.float32), grain_std=5.0, vig_strength=0.45, seed=77)
    Image.fromarray(arr.astype(np.uint8)).save(ASSETS / 'mirror_reflection.webp', 'WEBP', quality=86)
    print('mirror_reflection.webp', (ASSETS / 'mirror_reflection.webp').stat().st_size)


if __name__ == '__main__':
    build_keyart()
    build_scout_textures()
    build_honeycomb_photo()
    build_mirror_reflection()
    print('ALL_TEXTURES_READY')
