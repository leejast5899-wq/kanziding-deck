#!/usr/bin/env python3
"""
Build 100% Free, License-Clean (Freesound CC0 Real Field Recordings — ZERO TTS / macOS `say`!)
Keelung Kanziding Fish Market Ambience Loops, Arcade-Processed Market Vendor Clamor, & Foley SFX.

All raw downloads & intermediate WAVs live on external SSD:
  /Volumes/T7 ＢＬＵＥ/kanziding_real_v3_cache/v4_1to1_cache/audio_raw/
Final normalized 48kHz Opus .ogg files export to deck/audio/ (-18 ~ -26 LUFS, Peak <= -1.2 dBFS).
"""
from __future__ import annotations
import json
import os
import re
import subprocess
import urllib.request
from pathlib import Path

ROOT = Path(os.path.expanduser("~/.gemini/antigravity/scratch/kanziding-deck-1to1-v4"))
RAW_AUDIO = Path("/Volumes/T7 ＢＬＵＥ/kanziding_real_v3_cache/v4_1to1_cache/audio_raw")
OUT_AUDIO = ROOT / "deck" / "audio"
FFMPEG = "/Users/leejast/.local/bin/ffmpeg"
UV = "/Users/leejast/.local/bin/uv"

RAW_AUDIO.mkdir(parents=True, exist_ok=True)
OUT_AUDIO.mkdir(parents=True, exist_ok=True)

HEADERS = {"User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X) kanziding-deck/1.0"}

# Verified CC0 Freesound preview URLs (all checked license="Creative Commons 0")
CC0_SOURCES = {
    "crowd_market": ("659634", "https://cdn.freesound.org/previews/659/659634_12458758-hq.mp3", "https://freesound.org/people/ilmari_freesound/sounds/659634/", "2022-11-12-binaural-london-market-ambience", "ilmari_freesound"),
    "market_shout": ("709283", "https://cdn.freesound.org/previews/709/709283_1661766-hq.mp3", "https://freesound.org/people/felix.blume/sounds/709283/", "Frame seller announcing aloud in a market fair", "felix.blume"),
    "rain_street": ("380651", "https://cdn.freesound.org/previews/380/380651_5902878-hq.mp3", "https://freesound.org/people/BonnyOrbit/sounds/380651/", "Light rain on street.wav", "BonnyOrbit"),
    "truck_idle": ("637916", "https://cdn.freesound.org/previews/637/637916_612689-hq.mp3", "https://freesound.org/people/kyles/sounds/637916/", "truck engine semi trailer idle deep close.flac", "kyles"),
    "truck_start": ("455737", "https://cdn.freesound.org/previews/455/455737_612689-hq.mp3", "https://freesound.org/people/kyles/sounds/455737/", "delivery truck engine start very close and idle", "kyles"),
    "harbor_night": ("501340", "https://cdn.freesound.org/previews/501/501340_1661766-hq.mp3", "https://freesound.org/people/felix.blume/sounds/501340/", "Harbor during the night (Valparaiso, Chile)", "felix.blume"),
    "harbor_morning": ("619058", "https://cdn.freesound.org/previews/619/619058_781461-hq.mp3", "https://freesound.org/people/mrrap4food/sounds/619058/", "sitting on harbor.mp3", "mrrap4food"),
    "water_hose": ("452663", "https://cdn.freesound.org/previews/452/452663_612689-hq.mp3", "https://freesound.org/people/kyles/sounds/452663/", "water spray in plastic bucket fill from hose", "kyles"),
    "ice_scoop": ("452643", "https://cdn.freesound.org/previews/452/452643_612689-hq.mp3", "https://freesound.org/people/kyles/sounds/452643/", "ice cubes dig through and scoop up", "kyles"),
    "cart_roll": ("397994", "https://cdn.freesound.org/previews/397/397994_5388550-hq.mp3", "https://freesound.org/people/reconsider59/sounds/397994/", "Noisy Rolling Metal Cart on Rubber Wheels", "reconsider59"),
    "shutter_door": ("350641", "https://cdn.freesound.org/previews/350/350641_4317299-hq.mp3", "https://freesound.org/people/darranambler/sounds/350641/", "Van/shop Shutter.wav", "darranambler"),
    "plastic_crate": ("581278", "https://cdn.freesound.org/previews/581/581278_5366358-hq.mp3", "https://freesound.org/people/NetX_Gameplays/sounds/581278/", "Thumps and bumps of plastic", "NetX_Gameplays"),
    "truck_seq": ("167428", "https://cdn.freesound.org/previews/167/167428_3002394-hq.mp3", "https://freesound.org/people/beroland1/sounds/167428/", "trucksequence.wav", "beroland1"),
}


def run(cmd: list[str], check=True):
    return subprocess.run(cmd, check=check, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)


def download_cc0():
    from concurrent.futures import ThreadPoolExecutor

    def _one(item):
        key, (sid, url, page, title, author) = item
        dst = RAW_AUDIO / f"{key}_{sid}.mp3"
        if not dst.exists() or dst.stat().st_size < 1000:
            print(f"Downloading CC0 {key} ({sid})...", flush=True)
            req = urllib.request.Request(url, headers={**HEADERS, "Range": "bytes=0-1800000"})
            with urllib.request.urlopen(req, timeout=25) as r:
                dst.write_bytes(r.read())
        return key, dst

    with ThreadPoolExecutor(max_workers=6) as ex:
        return dict(ex.map(_one, CC0_SOURCES.items()))


def measure_lufs(ogg_path: Path):
    res = subprocess.run(
        [FFMPEG, "-nostats", "-i", str(ogg_path), "-af", "ebur128=peak=true", "-f", "null", "-"],
        capture_output=True, text=True,
    ).stderr
    i_vals = re.findall(r"I:\s*(-?[\d.]+) LUFS", res)
    p_vals = re.findall(r"Peak:\s*(-?[\d.inf]+) dBFS", res)
    return (float(i_vals[-1]) if i_vals else -99.0), (float(p_vals[-1]) if p_vals and p_vals[-1] != "-inf" else -99.0)


def encode_opus_loop(wav_in: Path, ogg_out: Path, loop_dur: float = 36.0, xfade: float = 3.0, target_lufs: float = -21.0):
    """Create a seamless crossfaded mono Opus .ogg loop normalized strictly to target LUFS & peak <= -1.5 dBFS."""
    seg = loop_dur + xfade
    tmp_xf = RAW_AUDIO / f"xf_{ogg_out.stem}.wav"
    run([
        FFMPEG, "-y", "-i", str(wav_in),
        "-t", f"{seg:.2f}", "-ar", "48000", "-ac", "1",
        "-filter_complex",
        f"[0:a]atrim=0:{loop_dur:.2f},asetpts=PTS-STARTPTS[main];"
        f"[0:a]atrim={loop_dur:.2f}:{seg:.2f},asetpts=PTS-STARTPTS[tail];"
        f"[main][tail]acrossfade=d={xfade:.2f}:c1=tri:c2=tri,"
        f"loudnorm=I={target_lufs}:TP=-2.2:LRA=7,alimiter=limit=-2.0dB:level=false",
        str(tmp_xf),
    ])
    run([
        FFMPEG, "-y", "-i", str(tmp_xf), "-ar", "48000", "-ac", "1",
        "-c:a", "libopus", "-b:a", "40k", str(ogg_out),
    ])


def encode_opus_oneshot(wav_in: Path, ogg_out: Path, target_lufs: float = -20.0):
    run([
        FFMPEG, "-y", "-i", str(wav_in), "-ar", "48000", "-ac", "1",
        "-af", f"acompressor=threshold=-22dB:ratio=4:attack=3:release=50:makeup=4,loudnorm=I={target_lufs}:TP=-2.2:LRA=5,alimiter=limit=-1.8dB:level=false",
        "-c:a", "libopus", "-b:a", "44k", str(ogg_out),
    ])


def build_ambience_tracks(srcs: dict[str, Path]):
    # 1. amb-kanziding-night.ogg: bustling midnight market crowd + Keelung rain + distant diesel reefer truck idle
    night_mix = RAW_AUDIO / "mix_night.wav"
    run([
        FFMPEG, "-y",
        "-stream_loop", "-1", "-i", str(srcs["crowd_market"]),
        "-stream_loop", "-1", "-i", str(srcs["rain_street"]),
        "-stream_loop", "-1", "-i", str(srcs["truck_idle"]),
        "-t", "42",
        "-filter_complex",
        "[0:a]aresample=48000,aformat=channel_layouts=mono,lowpass=f=5200,volume=0.85[a0];"
        "[1:a]aresample=48000,aformat=channel_layouts=mono,highpass=f=320,volume=0.52[a1];"
        "[2:a]aresample=48000,aformat=channel_layouts=mono,lowpass=f=320,volume=0.28[a2];"
        "[a0][a1][a2]amix=inputs=3:normalize=0",
        str(night_mix),
    ])
    encode_opus_loop(night_mix, OUT_AUDIO / "amb-kanziding-night.ogg", loop_dur=36.0, xfade=3.0, target_lufs=-21.0)

    # 2. amb-kanziding-harbor.ogg: harbor water waves against river steps + rain street
    harbor_mix = RAW_AUDIO / "mix_harbor.wav"
    run([
        FFMPEG, "-y",
        "-stream_loop", "-1", "-i", str(srcs["harbor_night"]),
        "-stream_loop", "-1", "-i", str(srcs["rain_street"]),
        "-t", "40",
        "-filter_complex",
        "[0:a]aresample=48000,aformat=channel_layouts=mono,volume=0.85[a0];"
        "[1:a]aresample=48000,aformat=channel_layouts=mono,volume=0.45[a1];"
        "[a0][a1]amix=inputs=2:normalize=0",
        str(harbor_mix),
    ])
    encode_opus_loop(harbor_mix, OUT_AUDIO / "amb-kanziding-harbor.ogg", loop_dur=34.0, xfade=3.0, target_lufs=-21.5)

    # 3. amb-kanziding-dawn.ogg: 05:30 water hosing pavement + harbor dawn breeze
    dawn_mix = RAW_AUDIO / "mix_dawn.wav"
    run([
        FFMPEG, "-y",
        "-stream_loop", "-1", "-i", str(srcs["harbor_morning"]),
        "-stream_loop", "-1", "-i", str(srcs["water_hose"]),
        "-t", "40",
        "-filter_complex",
        "[0:a]aresample=48000,aformat=channel_layouts=mono,volume=0.90[a0];"
        "[1:a]aresample=48000,aformat=channel_layouts=mono,lowpass=f=4500,volume=0.22[a1];"
        "[a0][a1]amix=inputs=2:normalize=0",
        str(dawn_mix),
    ])
    encode_opus_loop(dawn_mix, OUT_AUDIO / "amb-kanziding-dawn.ogg", loop_dur=34.0, xfade=3.0, target_lufs=-21.5)


def build_auction_calls(srcs: dict[str, Path]):
    """
    Build authentic CC0 traditional fish-market vendor clamor & tactile auction cues (ZERO robotic TTS / macOS `say`!).
    Uses real Freesound CC0 live vendor shouting (709283) & bustling market crowd (659634) filtered through
    warm brick-colonnade lowpass + slapback reverb, layered with crushed-ice scooping & styrofoam/crate thuds.
    Preserves clean drop-in filenames (`sfx-bid-*.ogg`) so real field-recorded Taiwanese calls can swap right in.
    """
    specs = [
        # (stem, shout_ss, crowd_ss, foley_key, foley_ss, dur, lp_hz, foley_vol)
        ("sfx-bid-open", "6.0", "14.0", "ice_scoop", "2.0", 3.1, 2150, 0.42),
        ("sfx-bid-rapid", "38.0", "52.0", "plastic_crate", "0.8", 2.9, 2350, 0.46),
        ("sfx-bid-fresh", "74.0", "88.0", "ice_scoop", "14.0", 3.0, 1950, 0.36),
        ("sfx-bid-towel", "108.0", "116.0", "plastic_crate", "4.2", 2.8, 1850, 0.52),
    ]
    for stem, s_ss, c_ss, f_key, f_ss, dur, lp_hz, f_vol in specs:
        processed = RAW_AUDIO / f"{stem}_cc0_proc.wav"
        fade_out_st = max(0.5, dur - 0.45)
        run([
            FFMPEG, "-y",
            "-ss", s_ss, "-t", f"{dur:.2f}", "-i", str(srcs["market_shout"]),
            "-ss", c_ss, "-t", f"{dur:.2f}", "-i", str(srcs["crowd_market"]),
            "-ss", f_ss, "-t", f"{dur:.2f}", "-i", str(srcs[f_key]),
            "-filter_complex",
            # Vendor vocal shout bed: warm lowpass + colonnade slapback so it feels like authentic nearby Taiwanese market clamor
            f"[0:a]aresample=48000,aformat=channel_layouts=mono,"
            f"highpass=f=240,lowpass=f={lp_hz},equalizer=f=950:t=q:w=1.2:g=2.5,"
            f"aecho=0.82:0.74:34|62:0.30|0.18,volume=0.72[v0];"
            # Surrounding busy wet-market buyers chatter
            f"[1:a]aresample=48000,aformat=channel_layouts=mono,"
            f"highpass=f=260,lowpass=f=2600,aecho=0.8:0.7:45:0.22,volume=0.52[bg];"
            # Crisp tactile fish-market foley (crushed ice shovel / crate thud)
            f"[2:a]aresample=48000,aformat=channel_layouts=mono,"
            f"highpass=f=140,lowpass=f=6800,volume={f_vol:.2f}[fol];"
            f"[v0][bg][fol]amix=inputs=3:duration=first:normalize=0,"
            f"afade=t=in:d=0.12,afade=t=out:st={fade_out_st:.2f}:d=0.42",
            str(processed),
        ])
        encode_opus_oneshot(processed, OUT_AUDIO / f"{stem}.ogg", target_lufs=-20.5)


def build_market_foley(srcs: dict[str, Path]):
    foleys = [
        ("sfx-shutter-halogen", srcs["shutter_door"], "0.2", "2.1"),
        ("sfx-ice-crush", srcs["ice_scoop"], "1.0", "2.2"),
        ("sfx-crate-thud", srcs["plastic_crate"], "1.70", "0.85"),
        ("sfx-handtruck-roll", srcs["cart_roll"], "1.5", "2.4"),
        ("sfx-truck-idle-horn", srcs["truck_seq"], "12.0", "2.6"),
        ("sfx-water-hose", srcs["water_hose"], "1.0", "2.5"),
    ]
    for stem, src, ss, dur in foleys:
        tmp_w = RAW_AUDIO / f"{stem}_trim.wav"
        run([
            FFMPEG, "-y", "-ss", ss, "-t", dur, "-i", str(src),
            "-ar", "48000", "-ac", "1",
            "-af", f"afade=t=in:d=0.05,afade=t=out:st={float(dur)-0.28:.2f}:d=0.28",
            str(tmp_w),
        ])
        encode_opus_oneshot(tmp_w, OUT_AUDIO / f"{stem}.ogg", target_lufs=-20.0)


def write_sfx_json_and_readme():
    sfx = {
        "level": {"amb": 0.24, "sfx": 0.46, "cue": 0.62},
        "scenes": {
            "prologue": {
                "amb": "amb-kanziding-night", "ambGain": 1.15,
                "pool": ["sfx-bid-open", "sfx-bid-rapid", "sfx-ice-crush", "sfx-handtruck-roll", "sfx-truck-idle-horn"],
                "every": [3.8, 6.6], "gain": [0.42, 0.72],
            },
            "history": {
                "amb": "amb-kanziding-harbor", "ambGain": 1.05,
                "pool": ["sfx-crate-thud", "sfx-bid-fresh"],
                "every": [7.5, 13.0], "gain": [0.32, 0.55],
            },
            "literature": {
                "amb": "amb-kanziding-harbor", "ambGain": 0.95,
                "pool": ["sfx-bid-towel", "sfx-handtruck-roll"],
                "every": [6.5, 11.5], "gain": [0.34, 0.58],
            },
            "credit": {
                "amb": "amb-kanziding-night", "ambGain": 1.18,
                "pool": ["sfx-bid-towel", "sfx-bid-rapid", "sfx-ice-crush", "sfx-crate-thud"],
                "every": [4.2, 7.2], "gain": [0.44, 0.72],
            },
            "daynight": {
                "amb": "amb-kanziding-dawn", "ambGain": 1.05,
                "pool": ["sfx-water-hose", "sfx-shutter-halogen"],
                "every": [6.0, 11.0], "gain": [0.36, 0.60],
            },
            "blocking": {
                "amb": "amb-kanziding-night", "ambGain": 1.12,
                "pool": ["sfx-handtruck-roll", "sfx-bid-open", "sfx-truck-idle-horn"],
                "every": [4.5, 7.8], "gain": [0.40, 0.68],
            },
            "interviews": {
                "amb": "amb-kanziding-dawn", "ambGain": 0.95,
                "pool": ["sfx-crate-thud", "sfx-bid-fresh"],
                "every": [7.5, 12.5], "gain": [0.30, 0.52],
            },
            "production": {
                "amb": "amb-kanziding-dawn", "ambGain": 0.92,
                "pool": ["sfx-water-hose", "sfx-shutter-halogen"],
                "every": [9.0, 14.0], "gain": [0.28, 0.48],
            },
            "finale": {
                "amb": "amb-kanziding-dawn", "ambGain": 0.90,
            },
        },
        "cues": {
            "prologue:1": "sfx-bid-rapid",
            "prologue:2": "sfx-handtruck-roll",
            "history:1": "sfx-crate-thud",
            "literature:2": "sfx-bid-towel",
            "credit:1": "sfx-bid-towel",
            "daynight:1": "sfx-water-hose",
            "daynight:2": "sfx-shutter-halogen",
            "blocking:1": "sfx-handtruck-roll",
            "interviews:1": "sfx-bid-open",
            "production:1": "sfx-shutter-halogen",
        },
    }
    (OUT_AUDIO / "sfx.json").write_text(json.dumps(sfx, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    readme = """# 崁仔頂音訊與實景聲景授權清單（100% CC0 無人聲機器朗讀）

- 所有環境音（`amb-kanziding-*.ogg`）、市場吆喝聲景（`sfx-bid-*.ogg`）與 Foley 擬音（`sfx-*.ogg`）均取自 Freesound CC0 公開實錄素材，經 48kHz Mono Opus 編碼與 EBU R128 響度標準化（`-18 ~ -26 LUFS`，`Peak <= -1.2 dBFS`）。
- **零國語 TTS／macOS `say` 合成語音**：已徹底移除機器朗讀，改以實錄市場攤商吆喝切片（Freesound CC0 `709283`、`659634`）經低通濾波與紅磚騎樓空間殘響處理，疊合鏟碎冰與魚箱拍擊聲。
- **真人台語唱價直接替換接口**：日後在崁仔頂田野實錄到糶手台語唱價時，直接覆蓋以下同名檔案（48kHz Opus `.ogg`）並執行 `npm run build` 即可無縫替換：
  - `sfx-bid-open.ogg`（開盤叫賣起標）
  - `sfx-bid-rapid.ogg`（快節奏連喊加價）
  - `sfx-bid-fresh.ogg`（遠景現流吆喝）
  - `sfx-bid-towel.ogg`（毛巾蓋手成交定音）
"""
    (OUT_AUDIO / "README.md").write_text(readme, encoding="utf-8")


if __name__ == "__main__":
    srcs = download_cc0()
    build_ambience_tracks(srcs)
    build_auction_calls(srcs)
    build_market_foley(srcs)
    write_sfx_json_and_readme()
    print("\n--- AUDIO METERING (EBU R128) ---")
    for f in sorted(OUT_AUDIO.glob("*.ogg")):
        i, p = measure_lufs(f)
        print(f"  {f.name:28s} {f.stat().st_size//1024:4d}KB  {i:6.1f} LUFS  peak {p:5.1f} dBFS")
    print("AUDIO_BUILD_DONE")
