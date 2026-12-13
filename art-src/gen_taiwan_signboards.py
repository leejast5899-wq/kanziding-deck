"""Generate weathered Taiwanese Kanziding fish-house signboards (8 distinct shops + atlas),
street sign, truck plates, EPS styrofoam box handwritten marker textures, and 3D archive textures."""
from __future__ import annotations
import math
import os
import random
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageFilter

ROOT = Path(os.path.expanduser("~/.gemini/antigravity/scratch/kanziding-deck-1to1-v4"))
FONTS = ROOT / "engine" / "vendor" / "fonts"
ASSETS = ROOT / "deck" / "assets"
OUT = Path("/Volumes/T7 ＢＬＵＥ/kanziding_real_v3_cache/v4_1to1_cache/textures")
OUT.mkdir(parents=True, exist_ok=True)
ASSETS.mkdir(parents=True, exist_ok=True)


def font(name: str, size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(str(FONTS / name), size)


def add_weathering(img: Image.Image, seed: int = 42, grime: float = 0.18) -> Image.Image:
    rng = random.Random(seed)
    w, h = img.size
    ov = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(ov)
    # Rain drip streaks from top edge
    for _ in range(int(w * 0.30)):
        x = rng.randint(0, w - 1)
        length = rng.randint(int(h * 0.14), int(h * 0.88))
        alpha = rng.randint(10, int(96 * grime * 2.4))
        d.line([(x, 0), (x + rng.randint(-3, 3), length)], fill=(12, 16, 22, alpha), width=rng.randint(1, 3))
    # Subtle salt-spray & rust corners
    for _ in range(int(w * 0.20)):
        x = rng.randint(0, w - 1)
        y = rng.randint(0, h - 1)
        r = rng.randint(2, 10)
        c = (58, 34, 20, rng.randint(12, 42)) if rng.random() < 0.48 else (18, 24, 28, rng.randint(10, 32))
        d.ellipse([x - r, y - r, x + r, y + r], fill=c)
    ov = ov.filter(ImageFilter.GaussianBlur(radius=1.1))
    out = Image.alpha_composite(img.convert("RGBA"), ov)
    return out.convert("RGB")


def draw_bolts(d: ImageDraw.ImageDraw, w: int, h: int, pad: int = 18, col=(180, 186, 192)):
    for bx in (pad, w - pad):
        for by in (pad, h - pad):
            d.ellipse([bx - 5, by - 5, bx + 5, by + 5], fill=col, outline=(36, 40, 46), width=2)


def make_horiz_sign_img(
    bg, border, title_col, sub_col, title: str, sub: str,
    title_font="NotoSerifTC-900.ttf", seed: int = 1, w: int = 1024, h: int = 256,
) -> Image.Image:
    img = Image.new("RGB", (w, h), bg)
    d = ImageDraw.Draw(img)
    # Subtle vertical aging gradient
    for y in range(h):
        k = 1.0 - 0.18 * (y / max(1, h - 1))
        d.line([(0, y), (w, y)], fill=(int(bg[0] * k), int(bg[1] * k), int(bg[2] * k)))
    d.rectangle([8, 8, w - 9, h - 9], outline=border, width=6)
    d.rectangle([18, 18, w - 19, h - 19], outline=border, width=2)
    f_t = font(title_font, 76 if len(title) <= 8 else 68)
    f_s = font("NotoSansTC-700.ttf", 30)
    d.text((w // 2, 98), title, font=f_t, fill=title_col, anchor="mm")
    d.text((w // 2, 192), sub, font=f_s, fill=sub_col, anchor="mm")
    draw_bolts(d, w, h, pad=24)
    return add_weathering(img, seed=seed, grime=0.20)


def make_vert_sign_img(
    bg, border, col, chars: list[str], sub: str,
    char_font="NotoSerifTC-900.ttf", seed: int = 11, w: int = 256, h: int = 1024,
) -> Image.Image:
    img = Image.new("RGB", (w, h), bg)
    d = ImageDraw.Draw(img)
    d.rectangle([8, 8, w - 9, h - 9], outline=border, width=7)
    d.rectangle([17, 17, w - 18, h - 18], outline=border, width=2)
    f_c = font(char_font, 118 if len(chars) <= 4 else 96)
    y0 = 148
    step = (h - 290) // max(1, len(chars) - 1) if len(chars) > 1 else 0
    for i, ch in enumerate(chars):
        d.text((w // 2, y0 + i * step), ch, font=f_c, fill=col, anchor="mm")
    f_s = font("NotoSansTC-700.ttf", 28)
    d.text((w // 2, h - 54), sub, font=f_s, fill=border, anchor="mm")
    draw_bolts(d, w, h, pad=18)
    return add_weathering(img, seed=seed, grime=0.17)


def make_all_shop_signboards():
    """Create 8 diverse Taiwanese fish-house signboards + pack into two clean WebP atlases."""
    horiz_specs = [
        ("sign_yilong.png", (16, 62, 44), (235, 196, 112), (247, 242, 224), (245, 206, 126),
         "崁仔頂 ・ 義隆現流魚行", "百年街屋老字號 ／ 生鮮海產批發 ・ 現流拍賣", "NotoSerifTC-900.ttf", 1),
        ("sign_shunfa.png", (112, 24, 22), (242, 212, 140), (248, 240, 218), (252, 214, 134),
         "順發水產行", "本港野生現流魚 ／ 急凍海鮮批發零售", "NotoSansTC-900.ttf", 2),
        ("sign_xiexing.png", (18, 46, 86), (236, 240, 246), (246, 248, 250), (144, 206, 244),
         "協興本港鮮魚", "基隆仁愛區孝一路 ／ 餐廳飯店新鮮配送", "NotoSerifTC-700.ttf", 3),
        ("sign_qingan.png", (228, 222, 206), (176, 36, 32), (20, 44, 82), (168, 34, 30),
         "慶安漁行・大盤批發", "現撈海魚 ・ 蝦蟹貝類 ・ 凌晨代客叫賣", "NotoSerifTC-900.ttf", 4),
        ("sign_wanjin.png", (22, 34, 52), (242, 166, 64), (248, 244, 232), (246, 190, 98),
         "丸進冷凍水產", "遠洋漁貨 ・ 鮪魚鮭魚急凍切塊批發", "NotoSansTC-900.ttf", 5),
        ("sign_ice.png", (16, 52, 74), (125, 211, 252), (236, 248, 255), (162, 226, 252),
         "崁仔頂製冰・衛生碎冰", "24H 保鮮碎冰塊 ・ 魚箱保麗龍批發", "NotoSansTC-700.ttf", 6),
        ("sign_haizhen.png", (84, 32, 18), (238, 198, 120), (248, 242, 226), (240, 204, 136),
         "海珍現流活魚行", "彭佳嶼釣客漁獲 ・ 白帶紅甘黑喉專賣", "NotoSerifTC-900.ttf", 7),
        ("sign_jinxing.png", (218, 172, 54), (24, 34, 48), (20, 28, 42), (132, 28, 24),
         "進興漁業批發", "基隆老牌漁行 ・ 雙北餐飲指定配合", "NotoSansTC-900.ttf", 8),
    ]
    vert_specs = [
        ("sign_yilong_vert.png", (18, 66, 46), (240, 200, 116), (250, 244, 226), ["義", "隆", "魚", "行"], "現流批發", "NotoSerifTC-900.ttf", 11),
        ("sign_qingan_vert.png", (232, 226, 212), (186, 40, 34), (20, 44, 82), ["慶", "安", "漁", "行"], "大盤拍賣", "NotoSerifTC-900.ttf", 12),
        ("sign_shunfa_vert.png", (116, 26, 24), (244, 214, 144), (250, 244, 224), ["順", "發", "水", "產"], "本港現撈", "NotoSansTC-900.ttf", 13),
        ("sign_xiexing_vert.png", (18, 48, 88), (238, 242, 248), (248, 250, 252), ["協", "興", "鮮", "魚"], "批發配送", "NotoSerifTC-700.ttf", 14),
        ("sign_wanjin_vert.png", (22, 34, 52), (244, 168, 64), (248, 244, 232), ["丸", "進", "冷", "凍"], "遠洋漁獲", "NotoSansTC-900.ttf", 15),
        ("sign_ice_vert.png", (16, 56, 80), (130, 214, 252), (238, 248, 255), ["崁", "仔", "製", "冰"], "24H碎冰", "NotoSansTC-700.ttf", 16),
        ("sign_haizhen_vert.png", (88, 34, 20), (242, 204, 124), (250, 244, 230), ["海", "珍", "活", "魚"], "海釣現流", "NotoSerifTC-900.ttf", 17),
        ("sign_jinxing_vert.png", (218, 172, 54), (24, 34, 48), (20, 28, 42), ["進", "興", "魚", "行"], "老牌漁行", "NotoSansTC-900.ttf", 18),
    ]

    h_atlas = Image.new("RGB", (1024, 256 * 8), (12, 16, 22))
    for i, (fn, bg, bd, tc, sc, tit, sub, tf, sd) in enumerate(horiz_specs):
        im = make_horiz_sign_img(bg, bd, tc, sc, tit, sub, title_font=tf, seed=sd, w=1024, h=256)
        im.save(OUT / fn, quality=92)
        h_atlas.paste(im, (0, i * 256))
    h_atlas.save(ASSETS / "signboards_horiz_atlas.webp", format="WEBP", quality=82, method=5)

    v_atlas = Image.new("RGB", (256 * 8, 1024), (12, 16, 22))
    for i, (fn, bg, bd, col, chars, sub, cf, sd) in enumerate(vert_specs):
        im = make_vert_sign_img(bg, bd, col, chars, sub, char_font=cf, seed=sd, w=256, h=1024)
        im.save(OUT / fn, quality=92)
        v_atlas.paste(im, (i * 256, 0))
    v_atlas.save(ASSETS / "signboards_vert_atlas.webp", format="WEBP", quality=82, method=5)


def make_road_sign():
    w, h = 512, 192
    img = Image.new("RGB", (w, h), (16, 98, 56))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([8, 8, w - 9, h - 9], radius=16, outline=(244, 246, 248), width=7)
    d.text((w // 2, 74), "孝 一 路", font=font("NotoSansTC-900.ttf", 68), fill=(246, 248, 250), anchor="mm")
    d.text((w // 2, 146), "Xiao 1st Rd.", font=font("JetBrainsMono-600.ttf", 34), fill=(236, 242, 246), anchor="mm")
    weathered = add_weathering(img, seed=71, grime=0.12)
    weathered.save(OUT / "sign_road.png", quality=95)
    weathered.save(ASSETS / "sign_road_xiao1.webp", format="WEBP", quality=86, method=5)


def make_eps_styrofoam_textures():
    """Generate realistic Taiwanese fish-market EPS styrofoam box textures with molded bead grain,
    damp dark water-stained bottom edge, crossed yellow packing tape, and black/red marker writing."""
    def base_foam(w: int, h: int, seed: int) -> Image.Image:
        rng = random.Random(seed)
        img = Image.new("RGB", (w, h), (218, 221, 224))
        d = ImageDraw.Draw(img)
        # Subtle molded EPS bead texture
        for _ in range(int(w * h * 0.018)):
            x = rng.randint(0, w - 1)
            y = rng.randint(0, h - 1)
            r = rng.randint(2, 5)
            v = rng.randint(196, 232)
            d.ellipse([x - r, y - r, x + r, y + r], outline=(v - 18, v - 16, v - 14), fill=(v, v + 2, v + 3))
        # Molded recessed structural ribs / border frame
        d.rectangle([10, 10, w - 11, h - 11], outline=(168, 174, 180), width=5)
        d.rectangle([20, 20, w - 21, h - 21], outline=(234, 236, 238), width=2)
        # Damp water-soaked dark gray-brown bottom edge (wet market floor splash!)
        ov = Image.new("RGBA", (w, h), (0, 0, 0, 0))
        od = ImageDraw.Draw(ov)
        stain_h = int(h * 0.34)
        for y in range(h - stain_h, h):
            t = (y - (h - stain_h)) / max(1, stain_h)
            a = int((t ** 1.6) * 145)
            od.line([(0, y), (w, y)], fill=(54, 60, 66, a))
        # Random fish-ice splashes & scuff marks
        for _ in range(65):
            sx = rng.randint(0, w - 1)
            sy = rng.randint(int(h * 0.35), h - 1)
            sr = rng.randint(4, 18)
            od.ellipse([sx - sr, sy - sr // 2, sx + sr, sy + sr // 2], fill=(64, 70, 76, rng.randint(18, 52)))
        ov = ov.filter(ImageFilter.GaussianBlur(radius=3.0))
        return Image.alpha_composite(img.convert("RGBA"), ov).convert("RGB")

    def draw_yellow_tape(img: Image.Image, rects: list[tuple[int, int, int, int]]) -> Image.Image:
        ov = Image.new("RGBA", img.size, (0, 0, 0, 0))
        od = ImageDraw.Draw(ov)
        for x0, y0, x1, y1 in rects:
            od.rectangle([x0, y0, x1, y1], fill=(208, 158, 56, 198), outline=(164, 118, 32, 220), width=2)
            # Glossy highlight streak on tape
            od.line([(x0 + 4, y0 + 3), (x1 - 4, y0 + 3)], fill=(252, 226, 146, 130), width=2)
        return Image.alpha_composite(img.convert("RGBA"), ov).convert("RGB")

    # Side A: 本港現流 / 紅甘 / 大尾 + crossed yellow tape
    side_a = base_foam(512, 256, seed=201)
    side_a = draw_yellow_tape(side_a, [(112, 0, 144, 256), (368, 0, 400, 256), (0, 108, 512, 134)])
    da = ImageDraw.Draw(side_a)
    da.text((256, 74), "本港現流", font=font("NotoSerifTC-900.ttf", 54), fill=(26, 28, 34), anchor="mm")
    da.text((246, 168), "紅甘  ・  大尾", font=font("NotoSansTC-900.ttf", 38), fill=(176, 30, 28), anchor="mm")
    da.text((448, 62), "基隆", font=font("NotoSansTC-700.ttf", 26), fill=(36, 40, 48), anchor="mm")
    da.ellipse([416, 38, 480, 86], outline=(176, 30, 28), width=4)
    add_weathering(side_a, seed=202, grime=0.14).save(OUT / "eps_box_side_a.png", quality=92)

    # Side B: 基隆崁仔頂 / 白帶 / 急 + crossed yellow tape
    side_b = base_foam(512, 256, seed=203)
    side_b = draw_yellow_tape(side_b, [(96, 0, 128, 256), (384, 0, 416, 256), (0, 116, 512, 142)])
    db = ImageDraw.Draw(side_b)
    db.text((256, 76), "基隆 ・ 崁仔頂", font=font("NotoSansTC-900.ttf", 48), fill=(24, 28, 36), anchor="mm")
    db.text((242, 174), "白帶魚 12斤", font=font("NotoSerifTC-900.ttf", 38), fill=(28, 34, 44), anchor="mm")
    db.text((62, 64), "急", font=font("NotoSerifTC-900.ttf", 42), fill=(182, 28, 24), anchor="mm")
    db.ellipse([34, 34, 90, 92], outline=(182, 28, 24), width=4)
    add_weathering(side_b, seed=204, grime=0.14).save(OUT / "eps_box_side_b.png", quality=92)

    # Top lid: cross yellow tape + molded lid groove + handwritten 義隆 02:15
    top = base_foam(512, 384, seed=205)
    dt = ImageDraw.Draw(top)
    dt.rectangle([28, 28, 484, 356], outline=(156, 162, 170), width=4)
    top = draw_yellow_tape(top, [(118, 0, 152, 384), (360, 0, 394, 384), (0, 174, 512, 208)])
    dt = ImageDraw.Draw(top)
    dt.text((256, 108), "義隆魚行  現流", font=font("NotoSansTC-900.ttf", 42), fill=(26, 30, 36), anchor="mm")
    dt.text((256, 282), "KEELUNG  02:15", font=font("JetBrainsMono-600.ttf", 30), fill=(172, 32, 28), anchor="mm")
    add_weathering(top, seed=206, grime=0.14).save(OUT / "eps_box_top.png", quality=92)


def make_plate():
    w, h = 512, 220
    img = Image.new("RGB", (w, h), (232, 234, 236))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([8, 8, w - 9, h - 9], radius=14, outline=(32, 36, 42), width=6)
    d.text((w // 2, 42), "基 隆 漁 運  ·  台 灣", font=font("NotoSansTC-700.ttf", 24), fill=(26, 92, 54), anchor="mm")
    d.text((w // 2, 134), "KE-0215", font=font("JetBrainsMono-600.ttf", 88), fill=(22, 24, 28), anchor="mm")
    add_weathering(img, seed=88, grime=0.12).save(OUT / "sign_plate.png", quality=95)


def make_reefer_livery():
    w, h = 1024, 320
    img = Image.new("RGB", (w, h), (222, 228, 234))
    d = ImageDraw.Draw(img)
    d.rectangle([0, 215, w, 242], fill=(24, 92, 162))
    d.rectangle([0, 248, w, 264], fill=(230, 128, 34))
    d.text((512, 108), "基隆現流 · 低溫水產配送", font=font("NotoSansTC-900.ttf", 68), fill=(18, 56, 108), anchor="mm")
    d.text((512, 184), "KANZIDING FRESH SEAFOOD LOGISTICS", font=font("JetBrainsMono-600.ttf", 26), fill=(72, 92, 118), anchor="mm")
    add_weathering(img, seed=99, grime=0.15).save(OUT / "sign_reefer_side.png", quality=95)


def make_monitor_screen():
    w, h = 512, 320
    img = Image.new("RGB", (w, h), (10, 16, 28))
    d = ImageDraw.Draw(img)
    d.rectangle([16, 16, w - 17, h - 17], outline=(56, 189, 248), width=3)
    d.ellipse([30, 30, 48, 48], fill=(239, 68, 68))
    d.text((58, 39), "REC 02:15:34  SONY ZV-E1  24-70 F2.8", font=font("JetBrainsMono-600.ttf", 19), fill=(247, 243, 232), anchor="lm")
    d.text((34, 86), "CH1 LAV -6dB SAFE  ||||||||||||||..", font=font("JetBrainsMono-400.ttf", 20), fill=(255, 146, 51), anchor="lm")
    d.text((34, 120), "CH2 SGN DIR-MIC    |||||||||||||||||.", font=font("JetBrainsMono-400.ttf", 20), fill=(56, 189, 248), anchor="lm")
    d.text((34, 182), "T14 田野檢核：不進圓心 / 45° 貼柱", font=font("NotoSansTC-700.ttf", 24), fill=(247, 243, 232), anchor="lm")
    d.text((34, 224), "OBS 微反應：眼神圓場・毛巾蓋手", font=font("NotoSansTC-500.ttf", 21), fill=(155, 184, 216), anchor="lm")
    d.line([(216, 160), (296, 160)], fill=(255, 174, 66), width=2)
    img.save(OUT / "sign_monitor_screen.png", quality=95)


def make_archive_book_atlas():
    w, h = 1024, 512
    img = Image.new("RGB", (w, h), (16, 26, 44))
    d = ImageDraw.Draw(img)
    entries = [
        ("01 電視紀實", "公視市場紀實", "缺白日作息", (20, 62, 108), (56, 189, 248)),
        ("02 行腳綜藝", "八大台灣第一", "偏美食獵奇", (26, 74, 96), (122, 167, 216)),
        ("03 深度圖文", "光華鏡週刊", "缺買家互證", (102, 46, 24), (255, 146, 51)),
        ("04 即時新聞", "中央社疫情", "缺疫後轉型", (28, 60, 104), (122, 167, 216)),
        ("05 影視戲劇", "浪流連春行", "僅作場景背", (18, 72, 110), (56, 189, 248)),
        ("06 地方走讀", "雨都漫步書", "缺魚行感受", (112, 52, 22), (255, 174, 66)),
        ("07 食魚專刊", "海大食魚刊", "缺臨場張力", (96, 42, 28), (255, 146, 51)),
    ]
    cw = w // 7
    f1 = font("JetBrainsMono-600.ttf", 24)
    f2 = font("NotoSerifTC-700.ttf", 28)
    f3 = font("NotoSansTC-500.ttf", 19)
    for i, (tag, tit, gap, bg, acc) in enumerate(entries):
        x0 = i * cw
        d.rectangle([x0 + 3, 6, x0 + cw - 3, h - 6], fill=bg, outline=acc, width=3)
        d.rectangle([x0 + 8, 18, x0 + cw - 8, 40], fill=acc)
        d.text((x0 + cw // 2, 72), tag[:2], font=f1, fill=(247, 243, 232), anchor="mm")
        for k, ch in enumerate(tit[:6]):
            d.text((x0 + cw // 2, 130 + k * 42), ch, font=f2, fill=(247, 243, 232), anchor="mm")
        d.text((x0 + cw // 2, 442), gap[:5], font=f3, fill=acc, anchor="mm")
    add_weathering(img, seed=55, grime=0.06).save(OUT / "archive_book_atlas.png", quality=95)


if __name__ == "__main__":
    make_all_shop_signboards()
    make_road_sign()
    make_eps_styrofoam_textures()
    make_plate()
    make_reefer_livery()
    make_monitor_screen()
    make_archive_book_atlas()
    print("SIGNBOARDS_AND_EPS_OK ->", len(list(OUT.glob("*.png"))), "PNGs in", OUT)
    print("ATLAS_WEBP_OK ->", [p.name for p in sorted(ASSETS.glob("sign*.webp"))])
