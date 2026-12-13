"""
100% Local Free Image-to-3D Reconstruction on Apple Silicon M6 (MPS)
using tencent/Hunyuan3D-2mini (hunyuan3d-dit-v2-mini-turbo).

1. Uses rembg BackgroundRemover to cleanly isolate each studio portrait.
2. Tight-crops foreground to its exact bounding box and generates:
   - <role>_front_dilated.png (24px edge-dilated RGBA->RGB so grazing triangles never sample background)
   - <role>_back_synth.png (hair/cap crown on top 13%, interpolated inner garment/pants/boots below so back view is seamless)
3. Reconstructs 360-degree 3D mesh with Hunyuan3DDiTFlowMatchingPipeline + FlashVDM and exports raw GLB to T7 BLUE.
"""
import os
import sys
import time
from pathlib import Path

os.environ.setdefault("HF_HOME", "/Volumes/T7 ＢＬＵＥ/kanziding_real_v3_cache/hf_home")
os.environ.setdefault("PYTORCH_ENABLE_MPS_FALLBACK", "1")

import cv2
import numpy as np
import torch
from PIL import Image

from hy3dgen.rembg import BackgroundRemover
from hy3dgen.shapegen import Hunyuan3DDiTFlowMatchingPipeline

PORTRAITS_DIR = Path("/Volumes/T7 ＢＬＵＥ/kanziding_real_v3_cache/portraits")
RAW_3D_DIR = Path("/Volumes/T7 ＢＬＵＥ/kanziding_real_v3_cache/raw_3d")
PREV_DIR = Path("/Volumes/T7 ＢＬＵＥ/kanziding_real_v3_cache/previews")
RAW_3D_DIR.mkdir(parents=True, exist_ok=True)
PREV_DIR.mkdir(parents=True, exist_ok=True)

ROLES = [
    "auctioneer",
    "auctioneer_inspect",
    "buyer",
    "apprentice",
    "guide",
    "dp",
    "sound",
]


def prepare_front_back_textures(rgba: Image.Image, role: str) -> Image.Image:
    """Crop RGBA tightly around alpha > 24, save dilated front and synthesized back textures."""
    arr = np.array(rgba.convert("RGBA"))
    alpha = arr[:, :, 3]
    ys, xs = np.where(alpha > 24)
    y0, y1 = int(ys.min()), int(ys.max()) + 1
    x0, x1 = int(xs.min()), int(xs.max()) + 1
    crop = arr[y0:y1, x0:x1]
    h, w = crop.shape[:2]

    # 1. Dilate foreground RGB outward by 28px into transparent pixels so grazing angles stay crisp
    mask_zero = (crop[:, :, 3] <= 24).astype(np.uint8) * 255
    bgr = cv2.cvtColor(crop[:, :, :3], cv2.COLOR_RGB2BGR)
    inpainted = cv2.inpaint(bgr, mask_zero, inpaintRadius=16, flags=cv2.INPAINT_TELEA)
    front_rgb = cv2.cvtColor(inpainted, cv2.COLOR_BGR2RGB)
    Image.fromarray(front_rgb).save(PREV_DIR / f"{role}_front_dilated.png")

    # 2. Synthesize clean seamless back texture (hair/cap crown for top 13%, row-interpolated garment below)
    back = front_rgb.copy()
    a_mask = crop[:, :, 3] > 28
    # Estimate hair/cap color from top 3%-10% foreground pixels
    top_y0, top_y1 = max(0, int(h * 0.02)), max(2, int(h * 0.10))
    crown_px = front_rgb[top_y0:top_y1][a_mask[top_y0:top_y1]]
    if len(crown_px) > 10:
        # Take darker half (hair/cap rather than forehead skin)
        lum = crown_px.mean(axis=1)
        dark_px = crown_px[lum <= np.percentile(lum, 55)]
        crown_col = np.median(dark_px if len(dark_px) else crown_px, axis=0)
    else:
        crown_col = np.array([35, 35, 38], dtype=np.float32)

    head_cut = int(h * 0.135)
    rng = np.random.default_rng(42)
    for y in range(h):
        cols = np.where(a_mask[y])[0]
        if len(cols) == 0:
            continue
        lx, rx = int(cols[0]), int(cols[-1])
        span = max(1, rx - lx)
        if y < head_cut:
            # Back of head: hair / cap color with subtle shading
            noise = rng.normal(0, 4.0, (w, 3))
            row_col = np.clip(crown_col + noise, 0, 255).astype(np.uint8)
            back[y] = row_col
        else:
            # Interpolate between inner-left and inner-right clothing/trouser/boot edge colors
            il = min(rx, lx + max(2, int(span * 0.14)))
            ir = max(lx, rx - max(2, int(span * 0.14)))
            c_left = front_rgb[y, il].astype(np.float32)
            c_right = front_rgb[y, ir].astype(np.float32)
            # Mild center-seam shading (darker slightly toward edges for natural 3D depth)
            ts = np.clip((np.arange(w) - lx) / span, 0.0, 1.0)[:, None]
            row_f = c_left * (1.0 - ts) + c_right * ts
            # Subtle fabric micro-grain
            row_f += rng.normal(0, 2.5, (w, 3))
            back[y] = np.clip(row_f, 0, 255).astype(np.uint8)

    # Smooth vertical seams slightly on back texture
    back = cv2.GaussianBlur(back, (5, 5), 1.2)
    Image.fromarray(back).save(PREV_DIR / f"{role}_back_synth.png")

    # Return padded square RGBA for Hunyuan3D-2mini shape diffusion
    side = int(max(h, w) * 1.14)
    sq = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    crop_pil = Image.fromarray(crop)
    sq.paste(crop_pil, ((side - w) // 2, (side - h) // 2))
    return sq


def main():
    only = [a for a in sys.argv[1:] if not a.startswith("--")]
    force = "--force" in sys.argv
    targets = [r for r in ROLES if not only or r in only]

    device = "mps" if torch.backends.mps.is_available() else "cpu"
    print(f"Loading Hunyuan3D-2mini-Turbo on device={device} (HF_HOME={os.environ['HF_HOME']})...", flush=True)
    rembg = BackgroundRemover()

    pipeline = Hunyuan3DDiTFlowMatchingPipeline.from_pretrained(
        "tencent/Hunyuan3D-2mini",
        subfolder="hunyuan3d-dit-v2-mini-turbo",
        use_safetensors=True,
        device=device,
        dtype=torch.float32,
    )
    pipeline.enable_flashvdm(mc_algo="mc")
    pipeline.to(device, torch.float32)

    for role in targets:
        src = PORTRAITS_DIR / f"{role}.jpg"
        out_raw = RAW_3D_DIR / f"{role}_raw.glb"
        if not src.exists():
            raise FileNotFoundError(src)

        t0 = time.time()
        img = Image.open(src).convert("RGB")
        rgba = rembg(img)
        if not (PREV_DIR / f"{role}_front_dilated.png").exists():
            sq_rgba = prepare_front_back_textures(rgba, role)
        else:
            arr = np.array(rgba.convert("RGBA"))
            ys, xs = np.where(arr[:, :, 3] > 24)
            crop = arr[int(ys.min()):int(ys.max()) + 1, int(xs.min()):int(xs.max()) + 1]
            h, w = crop.shape[:2]
            side = int(max(h, w) * 1.14)
            sq_rgba = Image.new("RGBA", (side, side), (0, 0, 0, 0))
            sq_rgba.paste(Image.fromarray(crop), ((side - w) // 2, (side - h) // 2))

        if not force and out_raw.exists() and out_raw.stat().st_size > 100_000:
            print(f"SKIP shape {role}: {out_raw} exists", flush=True)
            continue

        print(f"Reconstructing 3D shape for {role}...", flush=True)
        seed = 777 if force else 42
        steps = 16 if force else 8
        octree = 256 if force else 288
        mesh = pipeline(
            image=sq_rgba,
            num_inference_steps=steps,
            octree_resolution=octree,
            num_chunks=50000,
            generator=torch.manual_seed(seed),
            output_type="trimesh",
        )[0]
        if device == "mps":
            torch.mps.empty_cache()

        mesh.export(str(out_raw))
        print(f"DONE {role}: {out_raw.stat().st_size // 1024} KB in {time.time() - t0:.1f}s", flush=True)

    print("ALL_HY3D_SHAPES_DONE", flush=True)


if __name__ == "__main__":
    main()
