"""Generate custom dark psychological-thriller keyart (1920x1080 WebP) and audio beds/cues (.ogg) for 《樂天，女孩》."""
import math, os, pathlib, shutil, subprocess, wave
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = pathlib.Path(__file__).resolve().parent.parent
ASSETS = ROOT / 'deck' / 'assets'
AUDIO = ROOT / 'deck' / 'audio'

# 1. Remove unrelated demo assets (keep pov_phone.webp)
for p in list(ASSETS.glob('*')):
    if p.name != 'pov_phone.webp':
        p.unlink()

# 2. Synthesize 1920x1080 Key Art: Taipei Gym orange-red bleachers + vanity ring light + 2m hooded mascot silhouette + #23 glint
W, H = 1920, 1080
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
nx = xx / W
ny = yy / H

# Base obsidian gradient: darkroom left, subtle cold-cyan PT4C top-right, burnt crimson-orange stadium bleed lower-right
r = np.full((H, W), 8.0, dtype=np.float32)
g = np.full((H, W), 7.0, dtype=np.float32)
b = np.full((H, W), 11.0, dtype=np.float32)

# Cold cyan PT4C tube wash on upper-right
d_cyan = np.hypot((nx - 0.78) * 1.4, (ny - 0.22) * 1.6)
cyan_glow = np.exp(-d_cyan * d_cyan * 3.8)
r += cyan_glow * 18.0
g += cyan_glow * 52.0
b += cyan_glow * 70.0

# Taipei Gym D-section burnt orange-red stadium atmospheric wash on mid-right
d_org = np.hypot((nx - 0.68) * 1.2, (ny - 0.56) * 1.5)
org_glow = np.exp(-d_org * d_org * 4.5)
r += org_glow * 145.0
g += org_glow * 42.0
b += org_glow * 22.0

# Stepped stadium bleacher horizontal ribs on right half (subtle architectural depth)
bleacher_mask = np.clip((nx - 0.38) / 0.25, 0.0, 1.0) * np.clip((ny - 0.14) / 0.15, 0.0, 1.0) * np.clip((0.92 - ny) / 0.12, 0.0, 1.0)
step_wave = np.sin(ny * 85.0) * 0.5 + 0.5
step_edge = np.power(step_wave, 6.0)
r += bleacher_mask * step_edge * 42.0 * org_glow
g += bleacher_mask * step_edge * 13.0 * org_glow
b += bleacher_mask * step_edge * 8.0 * org_glow

# Glowing circular vanity mirror ring light (1/8 Black Pro-Mist halation bloom) at (0.69, 0.48)
cx, cy = W * 0.69, H * 0.48
dist = np.hypot(xx - cx, yy - cy)
ring_r = 255.0
# Core sharp ring + wide soft halation
ring_core = np.exp(-((dist - ring_r) / 7.5) ** 2)
ring_halo = np.exp(-((dist - ring_r) / 48.0) ** 2) * 0.42
ring_wide = np.exp(-((dist - ring_r) / 140.0) ** 2) * 0.16

r += ring_core * 255.0 + ring_halo * 220.0 + ring_wide * 140.0
g += ring_core * 224.0 + ring_halo * 140.0 + ring_wide * 52.0
b += ring_core * 175.0 + ring_halo * 95.0 + ring_wide * 38.0

# 18 discrete warm vanity bulbs along the ring
for i in range(18):
    ang = (i / 18.0) * math.tau
    bx = cx + math.cos(ang) * ring_r
    by = cy + math.sin(ang) * ring_r
    bd = np.hypot(xx - bx, yy - by)
    bulb = np.exp(-(bd / 11.0) ** 2)
    bulb_h = np.exp(-(bd / 32.0) ** 2) * 0.35
    r += bulb * 180.0 + bulb_h * 90.0
    g += bulb * 155.0 + bulb_h * 60.0
    b += bulb * 110.0 + bulb_h * 30.0

# Subtle dark honeycomb mesh pattern inside the mirror circle (S17 surveillance motif)
in_mirror = np.clip((ring_r - 12.0 - dist) / 18.0, 0.0, 1.0)
hx = (xx * 0.14)
hy = (yy * 0.14)
hex_pat = np.abs(np.sin(hx) * np.sin(hx * 0.5 + hy * 0.866) * np.sin(-hx * 0.5 + hy * 0.866))
mesh = np.clip((0.18 - hex_pat) * 6.0, 0.0, 1.0)
r = r * (1.0 - in_mirror * mesh * 0.45)
g = g * (1.0 - in_mirror * mesh * 0.45)
b = b * (1.0 - in_mirror * mesh * 0.45)

# Compose base RGB
img_arr = np.stack([np.clip(r, 0, 255), np.clip(g, 0, 255), np.clip(b, 0, 255)], axis=-1).astype(np.uint8)
img = Image.fromarray(img_arr, mode='RGB')

# Draw the ominous 2-meter hooded mascot silhouette standing inside/before the ring light (slightly tilted 10 deg)
sil = Image.new('RGBA', (W, H), (0, 0, 0, 0))
draw = ImageDraw.Draw(sil)

# Broad black windbreaker shoulders & torso
torso = [
    (int(cx - 210), H),
    (int(cx - 185), int(cy + 140)),
    (int(cx - 130), int(cy + 78)),
    (int(cx + 135), int(cy + 70)),
    (int(cx + 195), int(cy + 145)),
    (int(cx + 225), H),
]
draw.polygon(torso, fill=(6, 5, 8, 250))

# Oversized rigid mascot head (slightly tilted 12 deg — eerie stillness)
head_layer = Image.new('RGBA', (520, 520), (0, 0, 0, 0))
hd = ImageDraw.Draw(head_layer)
# Rounded mascot helmet + subtle ears
hd.ellipse([95, 110, 425, 420], fill=(8, 7, 11, 252))
hd.ellipse([75, 75, 185, 185], fill=(8, 7, 11, 252))
hd.ellipse([335, 75, 445, 185], fill=(8, 7, 11, 252))
# Subtle rim highlight on upper right edge of mask
hd.arc([97, 112, 423, 418], start=295, end=385, fill=(210, 145, 105, 120), width=4)
# Rigid grinning mouth slit (dark mesh with subtle red REC pinpoint inside)
hd.arc([160, 235, 360, 355], start=15, end=165, fill=(140, 42, 34, 150), width=5)
# Tiny eerie eyeglass reflection glint + crimson dot inside mouth mesh
hd.ellipse([246, 305, 256, 315], fill=(235, 48, 36, 220))
hd.line([(215, 295), (235, 290)], fill=(195, 225, 240, 110), width=2)
hd.line([(285, 290), (305, 295)], fill=(195, 225, 240, 110), width=2)

head_rot = head_layer.rotate(-11, resample=Image.BICUBIC)
sil.alpha_composite(head_rot, (int(cx - 260), int(cy - 275)))

# Slight soft edge blur on silhouette for atmospheric depth
sil_blur = sil.filter(ImageFilter.GaussianBlur(radius=1.2))
img = Image.alpha_composite(img.convert('RGBA'), sil_blur).convert('RGB')

# Add subtle 1.50:1 viewfinder corner ticks and red REC indicator in top-right (cinematic motif)
ov = Image.new('RGBA', (W, H), (0, 0, 0, 0))
od = ImageDraw.Draw(ov)
fx0, fy0, fx1, fy1 = 240, 120, 1680, 960
tk = 28
lc = (232, 201, 138, 95)
for (x, y, dx, dy) in [(fx0, fy0, tk, tk), (fx1, fy0, -tk, tk), (fx0, fy1, tk, -tk), (fx1, fy1, -tk, -tk)]:
    od.line([(x, y), (x + dx, y)], fill=lc, width=2)
    od.line([(x, y), (x, y + dy)], fill=lc, width=2)
# Subtle crimson glint at lower-right like the #23 pin tracker
od.ellipse([int(cx + 295), int(cy + 275), int(cx + 307), int(cy + 287)], fill=(235, 48, 36, 220))
ov_glow = ov.filter(ImageFilter.GaussianBlur(radius=6))
img = Image.alpha_composite(img.convert('RGBA'), ov_glow)
img = Image.alpha_composite(img, ov).convert('RGB')

# Add fine organic 35mm film grain & vignette
rng = np.random.default_rng(23)
arr = np.array(img, dtype=np.float32)
vig = 1.0 - 0.52 * np.clip(np.hypot((nx - 0.56) * 1.15, (ny - 0.5) * 1.25) - 0.35, 0.0, 1.0)
arr *= vig[..., None]
# Darken left side cleanly for crisp serif title legibility
left_veil = 1.0 - 0.45 * np.clip((0.48 - nx) / 0.48, 0.0, 1.0)
arr *= left_veil[..., None]
grain = rng.normal(0.0, 4.2, size=(H, W, 1)).astype(np.float32)
arr = np.clip(arr + grain, 0, 255).astype(np.uint8)
Image.fromarray(arr).save(ASSETS / 'keyart.webp', 'WEBP', quality=90)
print('wrote keyart.webp', (ASSETS / 'keyart.webp').stat().st_size)

# 3. Clean old bird/folk audio and synthesize psychological thriller audio suite
for p in list(AUDIO.glob('*.ogg')):
    p.unlink()

SR = 44100
FFMPEG = shutil.which('ffmpeg')

def save_ogg(name, stereo, target_db=-18.0):
    if not FFMPEG:
        raise FileNotFoundError('ffmpeg not found in PATH')
    # Normalize peak and RMS gently
    peak = np.max(np.abs(stereo)) + 1e-9
    rms = np.sqrt(np.mean(stereo ** 2)) + 1e-9
    target_rms = 10.0 ** (target_db / 20.0)
    gain = min(target_rms / rms, 0.85 / peak)
    y = np.clip(stereo * gain, -0.95, 0.95)
    pcm = (y * 32767.0).astype(np.int16)
    wav_path = AUDIO / f'_tmp_{name}.wav'
    ogg_path = AUDIO / f'{name}.ogg'
    with wave.open(str(wav_path), 'wb') as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm.tobytes())
    subprocess.run([FFMPEG, '-y', '-loglevel', 'error', '-i', str(wav_path), '-c:a', 'libvorbis', '-q:a', '4', str(ogg_path)], check=True)
    wav_path.unlink()
    print(f'wrote {name}.ogg', ogg_path.stat().st_size)

def loop_fade(arr, fade_s=1.2):
    n = int(fade_s * SR)
    w = np.linspace(0.0, 1.0, n, dtype=np.float32)[:, None]
    out = arr.copy()
    # Crossfade end into start for seamless loop
    out[:n] = out[:n] * w + out[-n:] * (1.0 - w)
    return out[:-n]

# A) arena.ogg (16s loop): D-minor dark stadium drone + haunting cello fifth + distant fluorescent shimmer
dur = 17.2
t = np.linspace(0, dur, int(SR * dur), endpoint=False, dtype=np.float32)
f0 = 36.71  # D1
sub = 0.55 * np.sin(2 * np.pi * f0 * t) + 0.35 * np.sin(2 * np.pi * (f0 * 2) * t + 0.4 * np.sin(2 * np.pi * 0.125 * t))
fifth = 0.22 * np.sin(2 * np.pi * 110.0 * t) * (0.65 + 0.35 * np.sin(2 * np.pi * 0.25 * t))
minor3 = 0.14 * np.sin(2 * np.pi * 174.61 * t) * (0.5 + 0.5 * np.sin(2 * np.pi * 0.1875 * t + 1.2))
eerie_hi = 0.06 * np.sin(2 * np.pi * 587.33 * t) * np.exp(-((t % 4.0) - 1.5) ** 2 / 0.4)
L = sub + fifth * 0.9 + minor3 * 1.1 + eerie_hi * 0.7
R = sub + fifth * 1.1 + minor3 * 0.9 + eerie_hi * 1.2
save_ogg('arena', loop_fade(np.stack([L, R], axis=-1)), target_db=-17.5)

# B) tension.ogg (16s loop): Noir investigative sub-pulse (75 BPM heartbeat throb) + tense Phrygian Eb tension
t = np.linspace(0, dur, int(SR * dur), endpoint=False, dtype=np.float32)
pulse_env = np.exp(-((t % 0.8) / 0.16)) * 0.65 + np.exp(-(((t - 0.24) % 0.8) / 0.12)) * 0.38
bass = np.sin(2 * np.pi * 43.65 * t) * pulse_env * 0.7  # F1 pulse
drone = 0.30 * np.sin(2 * np.pi * 73.42 * t) + 0.18 * np.sin(2 * np.pi * 77.78 * t)  # D2 + Eb2 minor-2nd tension
tick = np.sin(2 * np.pi * 1200.0 * t) * np.exp(-((t % 0.8) / 0.012)) * 0.06
L = bass + drone + tick * 1.1
R = bass + drone * 0.95 + tick * 0.7
save_ogg('tension', loop_fade(np.stack([L, R], axis=-1)), target_db=-17.5)

# C) climax.ogg (16s loop): S17 claustrophobic swelling dark strings + low dread pressure
t = np.linspace(0, dur, int(SR * dur), endpoint=False, dtype=np.float32)
swell = 0.55 + 0.45 * np.sin(2 * np.pi * (1.0 / 8.0) * t - 1.2)
dread = 0.55 * np.sin(2 * np.pi * 32.70 * t) + 0.32 * np.sin(2 * np.pi * 65.41 * t)
tritone = 0.22 * np.sin(2 * np.pi * 92.50 * t) * swell  # F#2 tritone over C
high_bow = 0.12 * np.sin(2 * np.pi * 523.25 * t + 2.0 * np.sin(2 * np.pi * 0.5 * t)) * swell
high_dissonance = 0.09 * np.sin(2 * np.pi * 554.37 * t) * swell  # C#5 rub
L = dread + tritone + high_bow + high_dissonance * 0.6
R = dread + tritone * 0.9 + high_bow * 0.7 + high_dissonance * 1.2
save_ogg('climax', loop_fade(np.stack([L, R], axis=-1)), target_db=-16.8)

# D) amb-room.ogg (12s loop): Quiet air-conditioned corridor + faint 60Hz fluorescent hum
dur_a = 13.0
t = np.linspace(0, dur_a, int(SR * dur_a), endpoint=False, dtype=np.float32)
rng_a = np.random.default_rng(7)
white = rng_a.normal(0, 1, size=(len(t), 2)).astype(np.float32)
# Simple lowpass moving average for warm dark room tone
kernel = np.ones(48, dtype=np.float32) / 48.0
room_l = np.convolve(white[:, 0], kernel, mode='same')
room_r = np.convolve(white[:, 1], kernel, mode='same')
hum = (0.12 * np.sin(2 * np.pi * 60.0 * t) + 0.06 * np.sin(2 * np.pi * 120.0 * t))[:, None]
amb = np.stack([room_l, room_r], axis=-1) * 0.8 + hum
save_ogg('amb-room', loop_fade(amb, 1.0), target_db=-24.0)

# E) sfx-shutter.ogg (1.1s): 12 fps mechanical DSLR mirror-slap burst (8 frames!)
dur_s = 1.1
n_s = int(SR * dur_s)
buf = np.zeros((n_s, 2), dtype=np.float32)
rng_s = np.random.default_rng(12)
for i in range(8):
    start = int((0.06 + i * (1.0 / 12.0)) * SR)
    seg = int(0.055 * SR)
    if start + seg >= n_s:
        break
    tt = np.linspace(0, 0.055, seg, dtype=np.float32)
    # Curtain open click + mirror return slap 16ms later
    click1 = rng_s.normal(0, 1, seg) * np.exp(-tt / 0.004) + 0.5 * np.sin(2 * np.pi * 1850 * tt) * np.exp(-tt / 0.003)
    tt2 = np.maximum(tt - 0.016, 0.0)
    mask2 = (tt >= 0.016).astype(np.float32)
    click2 = mask2 * (rng_s.normal(0, 0.8, seg) * np.exp(-tt2 / 0.005) + 0.4 * np.sin(2 * np.pi * 920 * tt2) * np.exp(-tt2 / 0.005))
    sig = (click1 + click2) * (0.92 + 0.08 * (i % 2))
    buf[start:start+seg, 0] += sig
    buf[start:start+seg, 1] += sig * 0.94
save_ogg('sfx-shutter', buf, target_db=-16.0)

# F) sfx-lock.ogg (0.8s): Crisp heavy VIP room door deadbolt metallic click
dur_l = 0.8
n_l = int(SR * dur_l)
tt = np.linspace(0, dur_l, n_l, dtype=np.float32)
rng_l = np.random.default_rng(99)
c1 = (rng_l.normal(0, 1, n_l) * 0.7 + np.sin(2 * np.pi * 1420 * tt) * 0.6 + np.sin(2 * np.pi * 320 * tt) * 0.8) * np.exp(-np.maximum(tt - 0.08, 0) / 0.009) * (tt >= 0.08)
c2 = (rng_l.normal(0, 1, n_l) * 0.9 + np.sin(2 * np.pi * 2180 * tt) * 0.5 + np.sin(2 * np.pi * 180 * tt) * 1.0) * np.exp(-np.maximum(tt - 0.19, 0) / 0.014) * (tt >= 0.19)
lock = np.stack([c1 + c2, (c1 + c2) * 0.96], axis=-1)
save_ogg('sfx-lock', lock, target_db=-15.5)

# G) sfx-ping.ogg (0.9s): Subtle crimson #23 tracker sonar ping
dur_p = 0.9
n_p = int(SR * dur_p)
tt = np.linspace(0, dur_p, n_p, dtype=np.float32)
ping = (np.sin(2 * np.pi * 1760 * tt) * 0.7 + np.sin(2 * np.pi * 3520 * tt) * 0.25) * np.exp(-tt / 0.18) * np.minimum(tt / 0.005, 1.0)
save_ogg('sfx-ping', np.stack([ping, ping], axis=-1), target_db=-20.0)
print('ALL ASSETS & AUDIO GENERATED')
