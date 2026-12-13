"""
Free Image-to-3D reconstruction for all 7 photorealistic Taiwanese cast portraits
using microsoft/TRELLIS.2 (ZeroGPU) with automatic failover to trellis-community/TRELLIS.
Saves high-res raw GLBs to /Volumes/T7 ＢＬＵＥ/kanziding_real_v3_cache/raw_3d/<role>.glb.
"""
from __future__ import annotations
import json
import mimetypes
import os
import sys
import time
import urllib.error
import urllib.request
import uuid
from pathlib import Path

PORTRAITS_DIR = Path("/Volumes/T7 ＢＬＵＥ/kanziding_real_v3_cache/portraits")
RAW_3D_DIR = Path("/Volumes/T7 ＢＬＵＥ/kanziding_real_v3_cache/raw_3d")
RAW_3D_DIR.mkdir(parents=True, exist_ok=True)

ROLES = [
    "auctioneer",
    "auctioneer_inspect",
    "buyer",
    "apprentice",
    "guide",
    "dp",
    "sound",
]

UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36"


def upload_file(base_url: str, file_path: Path) -> str:
    boundary = uuid.uuid4().hex
    mime = mimetypes.guess_type(str(file_path))[0] or "image/jpeg"
    data = file_path.read_bytes()
    body = (
        f"--{boundary}\r\n"
        f'Content-Disposition: form-data; name="files"; filename="{file_path.name}"\r\n'
        f"Content-Type: {mime}\r\n\r\n"
    ).encode("utf-8") + data + f"\r\n--{boundary}--\r\n".encode("utf-8")

    req = urllib.request.Request(
        f"{base_url}/gradio_api/upload",
        data=body,
        headers={
            "Content-Type": f"multipart/form-data; boundary={boundary}",
            "User-Agent": UA,
        },
    )
    with urllib.request.urlopen(req, timeout=60) as r:
        res = json.loads(r.read().decode("utf-8"))
        return res[0]


def call_sse(base_url: str, endpoint: str, payload_data: list, timeout: int = 240):
    req = urllib.request.Request(
        f"{base_url}/gradio_api/call/{endpoint}",
        data=json.dumps({"data": payload_data}).encode("utf-8"),
        headers={"Content-Type": "application/json", "User-Agent": UA},
    )
    with urllib.request.urlopen(req, timeout=30) as r:
        event_id = json.loads(r.read().decode("utf-8"))["event_id"]

    req_sse = urllib.request.Request(
        f"{base_url}/gradio_api/call/{endpoint}/{event_id}",
        headers={"User-Agent": UA},
    )
    last_event = None
    last_data = None
    with urllib.request.urlopen(req_sse, timeout=timeout) as r:
        for raw_line in r:
            line = raw_line.decode("utf-8", "ignore").strip()
            if line.startswith("event:"):
                last_event = line[6:].strip()
            elif line.startswith("data:"):
                last_data = line[5:].strip()
                if last_event == "error":
                    raise RuntimeError(f"{base_url}/{endpoint} SSE error: {last_data}")
                if last_event == "complete":
                    return json.loads(last_data)
    raise RuntimeError(f"{base_url}/{endpoint} ended without complete (last={last_event}: {last_data})")


def file_ref(base_url: str, uploaded_path: str, orig_name: str) -> dict:
    return {
        "path": uploaded_path,
        "url": f"{base_url}/gradio_api/file={uploaded_path}",
        "orig_name": orig_name,
        "meta": {"_type": "gradio.FileData"},
    }


def extract_url(obj, base_url: str) -> str | None:
    if isinstance(obj, dict):
        if "url" in obj and obj["url"]:
            return obj["url"]
        if "path" in obj and obj["path"]:
            return f"{base_url}/gradio_api/file={obj['path']}"
    if isinstance(obj, str) and obj.startswith("http"):
        return obj
    return None


def run_trellis2(img_path: Path, out_glb: Path):
    base = "https://microsoft-trellis-2.hf.space"
    up = upload_file(base, img_path)
    fobj = file_ref(base, up, img_path.name)
    pre_res = call_sse(base, "preprocess_image", [fobj], timeout=120)
    pre_img = pre_res[0]
    glb_res = call_sse(
        base,
        "generate_glb",
        [
            pre_img,
            42,          # seed
            "1024",      # resolution
            7.5, 0.7, 12, 5.0,
            7.5, 0.5, 12, 3.0,
            1.0, 0.0, 12, 3.0,
            60000,       # decimation_target
            2048,        # texture_size
        ],
        timeout=300,
    )
    url = extract_url(glb_res[0], base)
    if not url:
        raise RuntimeError(f"Unexpected TRELLIS.2 output: {glb_res}")
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=120) as r:
        out_glb.write_bytes(r.read())


def run_trellis_comm(img_path: Path, out_glb: Path):
    base = "https://trellis-community-trellis.hf.space"
    call_sse(base, "start_session", [], timeout=60)
    up = upload_file(base, img_path)
    fobj = file_ref(base, up, img_path.name)
    pre_res = call_sse(base, "preprocess_image", [fobj], timeout=120)
    pre_img = pre_res[0]
    gen_res = call_sse(
        base,
        "generate_and_extract_glb",
        [
            pre_img,
            [],     # multiimages
            False,  # is_multiimage
            42,     # seed
            7.5,    # ss_guidance_strength
            12,     # ss_sampling_steps
            3.0,    # slat_guidance_strength
            12,     # slat_sampling_steps
            "stochastic",
            0.95,   # mesh_simplify
            1024,   # texture_size
        ],
        timeout=300,
    )
    # gen_res returns [LiteModel3D, DownloadFile]
    url = extract_url(gen_res[1], base) or extract_url(gen_res[0], base)
    if not url:
        raise RuntimeError(f"Unexpected trellis-community output: {gen_res}")
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=120) as r:
        out_glb.write_bytes(r.read())


def main():
    only = sys.argv[1:]
    targets = [r for r in ROLES if not only or r in only]
    failures = []
    for role in targets:
        img = PORTRAITS_DIR / f"{role}.jpg"
        out = RAW_3D_DIR / f"{role}.glb"
        if out.exists() and out.stat().st_size > 100_000:
            print(f"SKIP {role}: already exists ({out.stat().st_size // 1024} KB)", flush=True)
            continue
        ok = False
        for engine_name, fn in [("TRELLIS.2", run_trellis2), ("trellis-community", run_trellis_comm)]:
            try:
                t0 = time.time()
                print(f"START {role} via {engine_name}...", flush=True)
                fn(img, out)
                print(f"DONE  {role} via {engine_name}: {out.stat().st_size // 1024} KB in {time.time()-t0:.1f}s", flush=True)
                ok = True
                break
            except Exception as e:
                print(f"WARN  {role} on {engine_name} failed: {e}", flush=True)
                if out.exists():
                    out.unlink()
        if not ok:
            failures.append(role)
    if failures:
        print(f"FAILED_ROLES: {failures}", flush=True)
        sys.exit(1)
    print("ALL_7_CAST_3D_DONE", flush=True)


if __name__ == "__main__":
    main()
