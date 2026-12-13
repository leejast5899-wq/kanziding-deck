"""Extract all embedded slide images from open iCloud Keynote tab 31, deduplicate, save WebPs to deck/assets/, and update cast.js."""
import base64
import hashlib
import json
import pathlib
import subprocess
import time
import io
import tempfile
from PIL import Image, ImageDraw, ImageOps

ROOT = pathlib.Path(__file__).resolve().parent.parent
RAW_DIR = ROOT / 'art-src' / 'keynote'
OUT = ROOT / 'deck' / 'assets'

SLIDE_TARGETS = {
    3: ['kn_s03_0'],
    5: ['kn_s05_0', 'kn_s05_1'],
    6: ['kn_s06_0', 'kn_s06_1'],
    7: ['kn_s07_0', 'kn_s07_1'],
    8: ['kn_s08_0', 'kn_s08_1'],
    9: ['kn_cast_coco_0', 'kn_cast_coco_1'],
    10: ['kn_cast_dancer1'],
    11: ['kn_cast_dancer2_0', 'kn_cast_dancer2_1'],
    12: ['kn_cast_kda'],
    13: ['kn_cast_mgr'],
    14: ['kn_loc_0', 'kn_loc_1', 'kn_loc_2'],
    15: ['kn_loc_3', 'kn_loc_4', 'kn_loc_5'],
    16: ['kn_makeup_0', 'kn_makeup_1', 'kn_makeup_2'],
    17: ['kn_fitting_0', 'kn_fitting_1', 'kn_fitting_2'],
    18: ['kn_art_0', 'kn_art_1', 'kn_art_2'],
}

REMOVE_OLD = {
    'prop_doll.webp',
    'still_honeycomb.webp',
    'still_cctv_a.webp',
    'still_corridor.webp',
}


def decode_image(raw_bytes: bytes) -> Image.Image:
    try:
        im = Image.open(io.BytesIO(raw_bytes))
        im = ImageOps.exif_transpose(im)
        return im.convert('RGB')
    except Exception:
        with tempfile.NamedTemporaryFile(suffix='.heic', delete=False) as tf:
            tf.write(raw_bytes)
            src_p = pathlib.Path(tf.name)
        png_p = src_p.with_suffix('.png')
        try:
            subprocess.run(['sips', '-s', 'format', 'png', str(src_p), '--out', str(png_p)], check=True, capture_output=True)
            with Image.open(png_p) as im:
                return ImageOps.exif_transpose(im).convert('RGB')
        finally:
            src_p.unlink(missing_ok=True)
            png_p.unlink(missing_ok=True)


def chrome_js(code: str) -> str:
    sc = f'tell application "Google Chrome" to execute (tab 31 of window 1) javascript {json.dumps(code)}'
    return subprocess.run(['osascript', '-e', sc], capture_output=True, text=True, check=True).stdout.rstrip('\n')


def main() -> None:
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    OUT.mkdir(parents=True, exist_ok=True)

    seen_hashes: dict[str, str] = {}
    extracted: list[tuple[str, Image.Image]] = []
    loc_idx = 0

    for slide_num, names in SLIDE_TARGETS.items():
        idx = slide_num - 1
        chrome_js(f"""(() => {{
          const el = [...document.querySelectorAll('.iw-slide-navigator-item-view')][{idx}];
          if (!el) return 'MISSING';
          el.scrollIntoView({{block: 'center'}});
          const r = el.getBoundingClientRect();
          const opts = {{bubbles: true, cancelable: true, clientX: r.left + 40, clientY: r.top + 25}};
          el.dispatchEvent(new MouseEvent('mousedown', opts));
          el.dispatchEvent(new MouseEvent('mouseup', opts));
          el.dispatchEvent(new MouseEvent('click', opts));
          return 'OK';
        }})()""")
        time.sleep(0.45)

        chrome_js(r"""(() => {
          window.__KN_B64 = null;
          const imgs = [...document.querySelectorAll('image')].filter(el => {
            const r = el.getBoundingClientRect();
            return r.left > 135 && r.width > 40 && r.height > 40;
          });
          Promise.all(imgs.map(async (el) => {
            const href = el.getAttribute('href') || el.getAttribute('xlink:href');
            const res = await fetch(href, {credentials: 'include'});
            const buf = await res.arrayBuffer();
            const bytes = new Uint8Array(buf);
            let bin = '';
            for (let i = 0; i < bytes.length; i += 8192) {
              bin += String.fromCharCode(...bytes.subarray(i, i + 8192));
            }
            return { b64: btoa(bin), w: Math.round(el.getBoundingClientRect().width), h: Math.round(el.getBoundingClientRect().height) };
          })).then(arr => { window.__KN_B64 = arr; }).catch(e => { window.__KN_B64 = {err: e.message}; });
          return imgs.length;
        })()""")

        for _ in range(30):
            st = chrome_js('window.__KN_B64 === null ? "WAIT" : (window.__KN_B64.err ? "ERR:" + window.__KN_B64.err : String(window.__KN_B64.length))')
            if st != 'WAIT':
                break
            time.sleep(0.2)

        if st.startswith('ERR:') or st == 'WAIT':
            raise RuntimeError(f'Slide {slide_num} fetch failed: {st}')

        count = int(st)
        for i in range(count):
            total_len = int(chrome_js(f'window.__KN_B64[{i}].b64.length'))
            parts = []
            for off in range(0, total_len, 200_000):
                parts.append(chrome_js(f'window.__KN_B64[{i}].b64.slice({off}, {off + 200_000})'))
            raw_bytes = base64.b64decode(''.join(parts))
            digest = hashlib.sha256(raw_bytes).hexdigest()

            if slide_num in (14, 15):
                if digest in seen_hashes:
                    print(f'Slide {slide_num:02d} img {i}: duplicate of {seen_hashes[digest]}, skipping')
                    continue
                name = f'kn_loc_{loc_idx}'
                loc_idx += 1
            else:
                name = names[i] if i < len(names) else f'kn_s{slide_num:02d}_{i}'

            seen_hashes[digest] = name
            (RAW_DIR / f'{name}.bin').write_bytes(raw_bytes)
            im = decode_image(raw_bytes)
            im.thumbnail((820, 820), Image.LANCZOS)
            out_path = OUT / f'{name}.webp'
            im.save(out_path, 'WEBP', quality=82, method=6)
            extracted.append((name, im))
            print(f'Saved {out_path.name}: {im.size}, {out_path.stat().st_size/1024:.1f} KB')

    chrome_js('delete window.__KN_B64; "ok"')

    for old in REMOVE_OLD:
        p = OUT / old
        if p.exists():
            p.unlink()
            print(f'Removed unused old asset: {old}')

    # Regenerate deck/scenes/lib/cast.js
    asp = {}
    for f in sorted(OUT.glob('*.webp')):
        with Image.open(f) as im:
            asp[f.stem] = round(im.width / im.height, 4)
    cast_js = (
        '// generated by tools/extract_keynote_assets.py: width/height of every asset in deck/assets/\n'
        'export const CAST = {\n'
        + ''.join(f'  {k}: {v},\n' for k, v in asp.items())
        + '};\n'
    )
    (ROOT / 'deck' / 'scenes' / 'lib' / 'cast.js').write_text(cast_js, encoding='utf8')
    print(f'Updated cast.js ({len(asp)} assets)')

    # Render QA contact sheet
    cols = 6
    rows = (len(extracted) + cols - 1) // cols
    cw, ch = 260, 240
    sheet = Image.new('RGB', (cols * cw, rows * ch), (20, 18, 24))
    draw = ImageDraw.Draw(sheet)
    for idx, (name, im) in enumerate(extracted):
        c, r = idx % cols, idx // cols
        fit = im.copy()
        fit.thumbnail((cw - 20, ch - 42), Image.LANCZOS)
        ox = c * cw + (cw - fit.width) // 2
        oy = r * ch + 28 + (ch - 42 - fit.height) // 2
        sheet.paste(fit, (ox, oy))
        draw.text((c * cw + 10, r * ch + 6), f'{name} {im.size}', fill=(240, 226, 200))
    sheet.save('/tmp/keynote_assets_qa.png', 'PNG')
    print(f'Saved /tmp/keynote_assets_qa.png ({len(extracted)} images)')


if __name__ == '__main__':
    main()
