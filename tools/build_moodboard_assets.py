"""Route B Asset Pipeline: Pure real-camera 1.50:1 cinema stills & darkroom moodboard pack from T7 Sony scouting photos."""
import math
import pathlib
import numpy as np
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageOps

T7 = pathlib.Path('/Volumes/T7 ＢＬＵＥ/03_專案素材歸檔/樂天女孩')
ROOT = pathlib.Path(__file__).resolve().parent.parent
ASSETS = ROOT / 'deck' / 'assets'
DOCS = ROOT / 'docs'


def cover_resize(img: Image.Image, tw: int, th: int, cx: float = 0.5, cy: float = 0.5) -> Image.Image:
    im = ImageOps.exif_transpose(img).convert('RGB')
    w, h = im.size
    scale = max(tw / w, th / h)
    nw, nh = int(round(w * scale)), int(round(h * scale))
    im = im.resize((nw, nh), Image.Resampling.LANCZOS)
    x0 = int(round((nw - tw) * cx))
    y0 = int(round((nh - th) * cy))
    return im.crop((x0, y0, x0 + tw, y0 + th))


def film_grade(
    im: Image.Image,
    *,
    contrast: float = 1.24,
    sat: float = 0.84,
    bright: float = 0.80,
    shadows=(6.0, 9.0, 14.0),
    highlights=(1.04, 0.99, 0.95),
    halation: float = 0.22,
    vig: float = 0.36,
    grain: float = 3.2,
    seed: int = 23,
) -> Image.Image:
    """Cohesive Kodak 2383 + 1/8 Black Pro-Mist psychological thriller film look."""
    im = ImageEnhance.Contrast(im).enhance(contrast)
    im = ImageEnhance.Color(im).enhance(sat)
    im = ImageEnhance.Brightness(im).enhance(bright)
    arr = np.array(im, dtype=np.float32)

    # 1/8 Black Pro-Mist soft highlight halation (warm reddish-amber film bloom)
    if halation > 0:
        blur = np.array(im.filter(ImageFilter.GaussianBlur(radius=12)), dtype=np.float32)
        hi = np.clip((blur - 145.0) / 110.0, 0.0, 1.0)
        bloom = blur * hi * halation
        arr[:, :, 0] += bloom[:, :, 0] * 1.15
        arr[:, :, 1] += bloom[:, :, 1] * 0.96
        arr[:, :, 2] += bloom[:, :, 2] * 0.88

    # Gentle film S-curve & split-tone (obsidian-teal shadows, preserved warm highlights)
    n = np.clip(arr / 255.0, 0.0, 1.0)
    scurve = n * n * (3.0 - 2.0 * n)
    arr = (0.72 * n + 0.28 * scurve) * 255.0

    # Split toning
    lum = (0.299 * arr[:, :, 0] + 0.587 * arr[:, :, 1] + 0.114 * arr[:, :, 2]) / 255.0
    sh_w = np.clip(1.0 - lum * 2.2, 0.0, 1.0)[..., None]
    hi_w = np.clip((lum - 0.35) / 0.65, 0.0, 1.0)[..., None]
    arr = arr * (1.0 - sh_w * 0.12) + np.array(shadows, dtype=np.float32) * sh_w
    arr = arr * (1.0 + (np.array(highlights, dtype=np.float32) - 1.0) * hi_w)

    # Lens vignette + fine organic 35mm grain
    h, w, _ = arr.shape
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    nx, ny = (xx / w - 0.5) * 2.0, (yy / h - 0.5) * 2.0
    v = 1.0 - vig * np.clip(np.hypot(nx * 0.85, ny * 1.05) - 0.45, 0.0, 1.2)
    rng = np.random.default_rng(seed)
    g_noise = rng.normal(0.0, grain, size=(h, w, 1)).astype(np.float32)
    arr = np.clip(arr * v[..., None] + g_noise, 0, 255)
    return Image.fromarray(arr.astype(np.uint8), 'RGB')


def clean_old_cartoon_assets():
    """Remove flat vector standees & old mismatched files (keep pov_phone.webp)."""
    keep = {'pov_phone.webp'}
    for p in list(ASSETS.glob('*.webp')):
        if p.name not in keep:
            p.unlink()


def build_keyart():
    """Pure photographic A24 cinema key art (1920x1080) from real Taipei Gym DSC09155 — zero vector cartoons."""
    W, H = 1920, 1080
    src = cover_resize(Image.open(T7 / '球場' / 'DSC09155.JPG'), W, H, cx=0.52, cy=0.52)
    graded = film_grade(
        src,
        contrast=1.34, sat=0.92, bright=0.64,
        shadows=(4.0, 6.0, 10.0), highlights=(1.14, 0.94, 0.88),
        halation=0.30, vig=0.44, grain=3.6, seed=23,
    )
    arr = np.array(graded, dtype=np.float32)
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    nx, ny = xx / W, yy / H

    # Deep cinema left gradient for crisp serif typography legibility
    left_veil = np.clip((0.56 - nx) / 0.56, 0.0, 1.0)
    arr *= (1.0 - 0.78 * (left_veil ** 1.35))[..., None]

    # Subtle cold-cyan 6500K PT4C atmosphere bleed on far upper-right edge
    d_cyan = np.hypot((nx - 0.90) * 1.4, (ny - 0.16) * 1.7)
    cyan = np.exp(-d_cyan * d_cyan * 4.5)
    arr[:, :, 0] += cyan * 10.0
    arr[:, :, 1] += cyan * 42.0
    arr[:, :, 2] += cyan * 56.0

    # Subtle optical vanity ring flare (pure optical bokeh/halation, no cartoon silhouette)
    cx, cy = W * 0.74, H * 0.50
    dist = np.hypot(xx - cx, yy - cy)
    ring_r = 215.0
    ring_soft = np.exp(-((dist - ring_r) / 22.0) ** 2) * 0.28 + np.exp(-((dist - ring_r) / 95.0) ** 2) * 0.14
    arr[:, :, 0] += ring_soft * 225.0
    arr[:, :, 1] += ring_soft * 155.0
    arr[:, :, 2] += ring_soft * 105.0

    img = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), 'RGB').convert('RGBA')
    ov = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    od = ImageDraw.Draw(ov)
    # Razor-thin 1.50:1 director's viewfinder ticks
    fx0, fy0, fx1, fy1, tk = 240, 120, 1680, 960, 26
    lc = (232, 201, 138, 115)
    for (x, y, dx, dy) in [(fx0, fy0, tk, tk), (fx1, fy0, -tk, tk), (fx0, fy1, tk, -tk), (fx1, fy1, -tk, -tk)]:
        od.line([(x, y), (x + dx, y)], fill=lc, width=2)
        od.line([(x, y), (x, y + dy)], fill=lc, width=2)
    # Subtle red REC dot on upper-right viewfinder frame
    od.ellipse([fx1 - 54, fy0 + 24, fx1 - 40, fy0 + 38], fill=(232, 52, 42, 220))
    out = Image.alpha_composite(img, ov).convert('RGB')
    out.save(ASSETS / 'keyart.webp', 'WEBP', quality=88)

    og = cover_resize(out, 1200, 630, cx=0.52, cy=0.5)
    og.save(DOCS / 'og.jpg', 'JPEG', quality=88)
    print(f'wrote keyart.webp ({(ASSETS / "keyart.webp").stat().st_size} B) & og.jpg')


def build_stills():
    """12 cohesive 1.50:1 (1200x800) real-camera graded film stills from T7."""
    specs = [
        # (output_key, relative_path, grade_kwargs)
        ('still_arena_wide',     '球場/DSC09142.JPG',         dict(contrast=1.24, sat=0.88, bright=0.80, highlights=(1.08, 0.96, 0.92), seed=1)),
        ('still_arena_bleacher', '球場/DSC09155.JPG',         dict(contrast=1.30, sat=0.95, bright=0.78, highlights=(1.12, 0.93, 0.88), halation=0.26, seed=2)),
        ('still_arena_deep',     '球場/DSC09150.JPG',         dict(contrast=1.32, sat=0.96, bright=0.72, highlights=(1.14, 0.90, 0.85), halation=0.24, seed=3)),
        ('still_entrance',       '球場/DSC09135.JPG',         dict(contrast=1.22, sat=0.78, bright=0.78, shadows=(8, 12, 18), highlights=(1.02, 0.98, 0.96), seed=4)),
        ('still_backstage',      '球場/DSC09180.JPG',         dict(contrast=1.28, sat=0.72, bright=0.72, shadows=(6, 12, 18), highlights=(0.96, 1.02, 1.06), seed=5)),
        ('still_darkroom_a',     '球場/DSC09185.JPG',         dict(contrast=1.36, sat=0.75, bright=1.08, shadows=(5, 8, 13), highlights=(1.08, 0.95, 0.92), halation=0.28, seed=6)),
        ('still_darkroom_b',     '球場/DSC09186.JPG',         dict(contrast=1.32, sat=0.68, bright=1.02, shadows=(5, 11, 18), highlights=(0.94, 1.02, 1.10), halation=0.22, seed=7)),
        ('still_cctv_a',         '球場/DSC09187.JPG',         dict(contrast=1.34, sat=0.88, bright=1.12, shadows=(4, 10, 16), highlights=(0.94, 1.04, 1.12), halation=0.14, vig=0.26, seed=8)),
        ('still_cctv_b',         '球場/DSC09190.JPG',         dict(contrast=1.28, sat=0.84, bright=1.05, shadows=(5, 11, 17), highlights=(0.94, 1.04, 1.10), halation=0.16, vig=0.28, seed=9)),
        ('still_corridor',       '球場/DSC09191.JPG',         dict(contrast=1.34, sat=0.64, bright=0.74, shadows=(5, 14, 22), highlights=(0.92, 1.03, 1.12), halation=0.24, seed=10)),
        ('still_studio_warm',    '家景樂天女孩/DSC09235.JPG', dict(contrast=1.22, sat=0.82, bright=0.76, shadows=(8, 6, 8), highlights=(1.10, 0.98, 0.88), halation=0.22, seed=11)),
        ('still_studio_dark',    '家景樂天女孩/DSC09242.JPG', dict(contrast=1.36, sat=0.68, bright=1.04, shadows=(5, 11, 17), highlights=(0.96, 1.02, 1.08), halation=0.22, seed=12)),
        ('still_night_alley',    '家景樂天女孩/DSC09270.JPG', dict(contrast=1.34, sat=0.78, bright=0.84, shadows=(5, 9, 15), highlights=(1.08, 0.96, 0.90), halation=0.26, seed=13)),
    ]

    for key, rel, kw in specs:
        src = cover_resize(Image.open(T7 / rel), 1200, 800)
        out = film_grade(src, **kw)
        if key == 'still_cctv_a':
            # Subtle CRT scanline + crimson border on CH06 VIDEO LOSS
            arr = np.array(out, dtype=np.float32)
            arr[::3, :, :] *= 0.88
            im_c = Image.fromarray(arr.astype(np.uint8)).convert('RGBA')
            ov = Image.new('RGBA', (1200, 800), (0, 0, 0, 0))
            d = ImageDraw.Draw(ov)
            d.rectangle([770, 480, 1160, 745], outline=(235, 54, 42, 210), width=4)
            d.ellipse([44, 38, 62, 56], fill=(242, 48, 38, 235))
            out = Image.alpha_composite(im_c, ov).convert('RGB')
        p = ASSETS / f'{key}.webp'
        out.save(p, 'WEBP', quality=83)
        print(f'wrote {p.name:26s} {p.stat().st_size:7d} B')


def build_honeycomb_print():
    """Authentic 4x6 stealth print: real DSC09191 seen through black hexagonal mascot mouth mesh + physical border."""
    W, H = 1200, 800
    bg = cover_resize(Image.open(T7 / '球場' / 'DSC09191.JPG'), W, H, cx=0.48, cy=0.52)
    graded = film_grade(bg, contrast=1.36, sat=0.68, bright=0.78, halation=0.22, vig=0.25, grain=4.2, seed=53)
    arr = np.array(graded, dtype=np.float32)

    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    nx, ny = (xx / W - 0.5) * 2.0, (yy / H - 0.5) * 2.0
    rad = np.hypot(nx * 0.94, ny * 1.15)

    # Hexagonal breathable mesh overlay
    s = 28.0
    u = xx / s
    v = yy / (s * 0.8660254)
    a = np.abs(((u + 0.5 * np.floor(v)) % 1.0) - 0.5)
    b = np.abs((v % 1.0) - 0.5)
    d_hex = np.maximum(a * 1.15, b * 0.866 + a * 0.5)
    mesh_solid = np.clip((d_hex - 0.34) / 0.12, 0.0, 1.0)
    edge_w = 0.52 + 0.48 * np.clip(rad, 0.0, 1.0)
    arr *= (1.0 - mesh_solid * edge_w * 0.88)[..., None]

    # Deep mouth-opening oval vignette
    rim = np.clip((rad - 0.54) / 0.52, 0.0, 1.0)
    arr *= (1.0 - rim * 0.90)[..., None]

    inner = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), 'RGB')
    paper = Image.new('RGB', (W, H), (230, 222, 208))
    bdr = 38
    paper.paste(inner.resize((W - bdr * 2, H - bdr * 2), Image.Resampling.LANCZOS), (bdr, bdr))
    # Subtle dried coffee stain on bottom-right photo border
    p_arr = np.array(paper, dtype=np.float32)
    d_cof = np.hypot((xx - W * 0.85) / 160.0, (yy - H * 0.83) / 120.0)
    cof = np.exp(-d_cof * d_cof * 1.6) * 0.42
    p_arr[:, :, 0] *= (1.0 - cof * 0.35)
    p_arr[:, :, 1] *= (1.0 - cof * 0.58)
    p_arr[:, :, 2] *= (1.0 - cof * 0.78)
    out_p = ASSETS / 'still_honeycomb.webp'
    Image.fromarray(np.clip(p_arr, 0, 255).astype(np.uint8)).save(out_p, 'WEBP', quality=85)
    print(f'wrote {out_p.name:26s} {out_p.stat().st_size:7d} B')


def regrade_pov_phone():
    """Tone down bright warm blue-magpie pov_phone.webp into moody darkroom cinema hands (keeps exact screen box!)."""
    p = ASSETS / 'pov_phone.webp'
    if not p.exists():
        return
    im = Image.open(p).convert('RGBA')
    rgb = im.convert('RGB')
    alpha = im.split()[3]
    rgb = ImageEnhance.Color(rgb).enhance(0.45)
    rgb = ImageEnhance.Brightness(rgb).enhance(0.55)
    rgb = ImageEnhance.Contrast(rgb).enhance(1.18)
    arr = np.array(rgb, dtype=np.float32)
    arr[:, :, 0] *= 0.92
    arr[:, :, 1] *= 0.94
    arr[:, :, 2] *= 1.06
    out = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), 'RGB').convert('RGBA')
    out.putalpha(alpha)
    out.save(p, 'WEBP', quality=88)
    print(f'regraded pov_phone.webp ({p.stat().st_size} B)')


if __name__ == '__main__':
    clean_old_cartoon_assets()
    build_keyart()
    build_stills()
    build_honeycomb_print()
    regrade_pov_phone()
    print('ROUTE_B_ASSETS_READY')
