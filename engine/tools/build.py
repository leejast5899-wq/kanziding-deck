"""Build one self-contained HTML: subset Noto Sans/Serif TC + JetBrains Mono fonts to the characters used, bundle the JS with esbuild,
inline everything. Usage: python3 -I tools/build.py <deck-dir> <version> [--dev]
A deck dir holds deck.json ({name, title, lang}), scenes/index.js (export const SCENES = [...]) and optional assets/**/*.jpg.
It can live anywhere; scenes import the engine as '@engine/...'. Output: <deck-dir>/build/<name>_v<version>.html
Needs: Python 3.10+, fontTools (pip install fonttools brotli), esbuild (tools/bin/esbuild, on PATH, or via npx),
and the font TTFs in vendor/fonts (SIL OFL 1.1, see vendor/fonts/README.md)."""
import base64, io, pathlib, re, shutil, subprocess, sys

from fontTools import subset
from fontTools.ttLib import TTFont

ROOT = pathlib.Path(__file__).resolve().parent.parent
import json
args = [a for a in sys.argv[1:] if not a.startswith('--')]
if len(args) < 2: sys.exit('usage: python3 -I tools/build.py <deck-dir> <version> [--dev]')
DECK = pathlib.Path(args[0]).resolve(); ver = args[1]
dev = '--dev' in sys.argv
meta = json.loads((DECK / 'deck.json').read_text(encoding='utf-8'))
DECK_NAME, DECK_TITLE, DECK_LANG = meta['name'], meta.get('title', meta['name']), meta.get('lang', 'en')
# optional Open Graph / Twitter card (deck.json "og": {url, image, description, site}); image is relative to url
import html as _html
def _og_tags():
    og = meta.get('og') or {}
    if not og.get('url'): return ''
    e = lambda v: _html.escape(str(v), quote=True)
    img = og['url'].rstrip('/') + '/' + og['image'].lstrip('/') if og.get('image') else ''
    desc = og.get('description', '')
    t = [f'<meta name="description" content="{e(desc)}">', f'<link rel="canonical" href="{e(og["url"])}">',
         '<meta property="og:type" content="website">', f'<meta property="og:url" content="{e(og["url"])}">',
         f'<meta property="og:title" content="{e(DECK_TITLE)}">', f'<meta property="og:description" content="{e(desc)}">',
         f'<meta property="og:site_name" content="{e(og.get("site", DECK_TITLE))}">', f'<meta property="og:locale" content="{e({"zh-Hant": "zh_TW", "zh-TW": "zh_TW", "zh-Hans": "zh_CN", "zh-CN": "zh_CN", "ko": "ko_KR", "ja": "ja_JP", "en": "en_US"}.get(DECK_LANG, DECK_LANG.replace("-", "_")))}">',
         '<meta name="twitter:card" content="summary_large_image">', f'<meta name="twitter:title" content="{e(DECK_TITLE)}">', f'<meta name="twitter:description" content="{e(desc)}">']
    if img: t[5:5] = [f'<meta property="og:image" content="{e(img)}">', '<meta property="og:image:width" content="1200">', '<meta property="og:image:height" content="630">', f'<meta property="og:image:alt" content="{e(DECK_TITLE)}">']; t.append(f'<meta name="twitter:image" content="{e(img)}">')
    return '\n'.join(t) + '\n'
OG_TAGS = _og_tags()
entry = 'src/main_dev.js' if dev else 'src/main.js'

chars = set(chr(c) for c in range(0x20, 0x7F))
chars |= set('·×±°%→←↑↓…“”‘’「」『』《》〈〉—–―•∙★☆♥♡✓✔︎①②③④⑤⑥⑦⑧⑨⑩🔊🔇')
REPO_DECK = ROOT.parent / 'deck'  # dev decks under deck-dev-*/ reuse the real deck's text
for f in [*(ROOT / 'src').rglob('*.js'), *(f for d in {DECK, REPO_DECK} if d.exists() for f in d.rglob('*.js') if 'build' not in f.parts), *DECK.glob('*.json')]:
    if f.name.startswith('._'): continue
    chars |= set(f.read_text(encoding='utf-8'))
extra = ROOT / 'src' / 'charset.extra.txt'
if extra.exists():
    chars |= set(extra.read_text(encoding='utf-8'))
chars = {c for c in chars if ord(c) >= 0x20}
text = ''.join(sorted(chars))
FONTS = [('sans', 'NotoSansTC', [300, 400, 500, 700, 900]), ('serif', 'NotoSerifTC', [500, 700, 900]), ('mono', 'JetBrainsMono', [400, 600])]
fonts = {}
for fam, file, weights in FONTS:
    for w in weights:
        ttf = ROOT / 'vendor' / 'fonts' / f'{file}-{w}.ttf'
        if not ttf.exists(): sys.exit(f'missing font {ttf.name}: see vendor/fonts/README.md')
        font = TTFont(ttf)
        opts = subset.Options(); opts.flavor = 'woff2'; opts.layout_features = ['*']; opts.name_IDs = ['*']; opts.notdef_outline = True
        s = subset.Subsetter(opts); s.populate(text=text); s.subset(font)
        buf = io.BytesIO(); font.flavor = 'woff2'; font.save(buf)
        fonts[f'{fam}-{w}'] = 'data:font/woff2;base64,' + base64.b64encode(buf.getvalue()).decode()
fonts_js = 'window.__DECK=' + json.dumps(meta, ensure_ascii=False) + ';window.__FONTS={' + ','.join(f'"{k}":"{v}"' for k, v in fonts.items()) + '};'
assets = {}
MIME = {'.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.glb': 'model/gltf-binary'}
ASSET_DIR = DECK / 'assets' if (DECK / 'assets').exists() else REPO_DECK / 'assets'   # dev decks share the film's cast
all_files = sorted(f for f in ASSET_DIR.rglob('*') if not f.name.startswith('._')) if ASSET_DIR.exists() else []
all_keys = {f.relative_to(ASSET_DIR).as_posix().rsplit('.', 1)[0] for f in all_files if f.suffix.lower() in MIME}
SKIP_ASSETS = {'pov_phone', 'ground_asphalt_rough'}
for f in all_files:
    if f.suffix.lower() not in MIME: continue
    key = f.relative_to(ASSET_DIR).as_posix().rsplit('.', 1)[0]
    # Skip unused legacy cut-paper hand / unused roughness map / 2D cast fallbacks when 3D maquettes exist
    if key in SKIP_ASSETS: continue
    if key.startswith('cast_') and ('maquette_' + key[5:]) in all_keys: continue
    assets[key] = 'data:' + MIME[f.suffix.lower()] + ';base64,' + base64.b64encode(f.read_bytes()).decode()
fonts_js += 'window.__ASSETS={' + ','.join(f'"{k}":"{v}"' for k, v in assets.items()) + '};'
# recorded music: deck/audio/*.mp3 (preferred for Safari/iOS/universal playback) or *.ogg → window.__AUDIO = {key: base64}. Its own <script> AFTER the film's code, so the
# loader shows before the browser parses ~9 MB of base64; the audio engine reads it lazily (after the first click).
AUDIO_DIR = DECK / 'audio'
skip = set((meta.get('music') or {}).get('exclude', []))   # e.g. a title-card loop: nothing can play before the first click
audio_files = {}
if AUDIO_DIR.exists():
    for f in sorted(AUDIO_DIR.glob('*.ogg')):
        if not f.name.startswith('._') and f.stem not in skip:
            audio_files[f.stem] = f
    for f in sorted(AUDIO_DIR.glob('*.mp3')):
        if not f.name.startswith('._') and f.stem not in skip:
            audio_files[f.stem] = f
audio = {k: base64.b64encode(audio_files[k].read_bytes()).decode() for k in sorted(audio_files)}
audio_js = 'window.__AUDIO={' + ','.join(f'"{k}":"{v}"' for k, v in audio.items()) + '};' if audio else ''
# deck/audio/sfx.json: ambience beds + one-shot pools + fixed cues (see engine/src/audio/ambience.js)
if (AUDIO_DIR / 'sfx.json').exists(): audio_js += 'window.__SFX=' + json.dumps(json.loads((AUDIO_DIR / 'sfx.json').read_text(encoding='utf-8')), ensure_ascii=False) + ';'


(DECK / 'build').mkdir(exist_ok=True)
out_js = DECK / 'build' / '_bundle.js'
local = ROOT / 'tools' / 'bin' / 'esbuild'
esb = [str(local)] if local.exists() else [shutil.which('esbuild')] if shutil.which('esbuild') else [shutil.which('npx') or 'npx', '--yes', 'esbuild@0.25']
cmd = [*esb, entry, '--bundle', '--format=iife', '--target=es2022', '--charset=utf8',
       '--alias:three=./vendor/three/three.module.js', '--alias:@three-addons=./vendor/three', '--alias:@engine=./src', f'--alias:@deck={DECK}', '--legal-comments=none', f'--outfile={out_js}', '--log-level=warning']
if not dev:
    cmd.append('--minify')
r = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True)
if r.returncode:
    print(r.stdout, r.stderr); sys.exit(1)
if r.stderr.strip():
    print(r.stderr)
js = out_js.read_text(encoding='utf-8').replace('</script', '<\\/script')
lic = (ROOT / 'vendor' / 'three' / 'LICENSE').read_text(encoding='utf-8').strip()

CSS = """
:root{--panel:rgba(12,14,22,.92);--text:#f2f4f8;--dim:#a4abb8;--sel:#ffcf6b;color-scheme:dark}
html,body{height:100%}
body{margin:0;overflow:hidden;background:#000;color:var(--text);font:15px/1.5 "NotoSansTC",system-ui,-apple-system,"Segoe UI",sans-serif}
#stage,#ui{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);width:min(100vw,calc(100vh*16/9));height:min(100vh,calc(100vw*9/16))}
@supports (height:100dvh){#stage,#ui{width:min(100dvw,calc(100dvh*16/9));height:min(100dvh,calc(100dvw*9/16))}}
#stage{display:block;outline:none;touch-action:none;background:#000}
#ui{pointer-events:none;overflow:hidden}
#ui>*{pointer-events:auto}
body.idle{cursor:none}
.notes{position:absolute;left:0;right:0;bottom:0;padding:18px 28px 22px;background:var(--panel);display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px 32px;align-items:start}
.notes p{margin:0;max-width:72ch;font-size:19px;white-space:pre-line}
.notes .meta{color:var(--dim);font-variant-numeric:tabular-nums;text-align:right;white-space:nowrap}
.over{position:absolute;inset:0;background:rgba(8,10,16,.96);overflow:auto;padding:40px;display:grid;grid-template-columns:repeat(auto-fill,minmax(min(270px,100%),1fr));gap:22px;align-content:start}
.over button{all:unset;cursor:pointer;display:grid;gap:8px}
.over .th{aspect-ratio:16/9;background:#1b2030 center/cover;outline:2px solid transparent;outline-offset:3px;border-radius:6px}
.over .th.empty{background:linear-gradient(135deg,#1b2338,#2a3350)}
.over button:hover .th,.over button:focus-visible .th,.over button[aria-current=true] .th{outline-color:var(--sel)}
.over span{color:var(--dim);font-size:14px}
.help{position:absolute;right:24px;bottom:24px;background:var(--panel);padding:18px 22px;display:grid;grid-template-columns:auto auto;gap:4px 20px;max-width:calc(100vw - 48px);border-radius:10px}
.help b{font-weight:500}.help span{color:var(--dim)}
.toast{position:absolute;left:50%;top:calc(50*var(--u));transform:translate(-50%,-50%);padding:0;font:500 max(12px,calc(18*var(--u)))/1 "NotoSerifTC",serif;letter-spacing:.5em;color:#ffd696;text-shadow:0 1px 8px rgba(0,0,0,.7);transition:opacity .4s}
.load{--u:calc(var(--s,1)*1px);position:absolute;inset:0;background:#090608;overflow:hidden;color:#f5eee4;transition:opacity 1.2s ease,filter 1.2s ease;cursor:default;z-index:40}
.load.gone{opacity:0;filter:blur(6px) brightness(1.2);pointer-events:none}
.load .art{position:absolute;inset:0;background:#0c080a center/cover no-repeat;transform-origin:66% 46%;animation:ka 48s cubic-bezier(.2,.6,.3,1) both}
@keyframes ka{from{transform:scale(1.075);filter:brightness(.55) saturate(.85)}12%{filter:brightness(1) saturate(1)}to{transform:scale(1)}}
.load .veil{position:absolute;inset:0;background:radial-gradient(70% 60% at 22% 30%,rgba(12,6,8,.76) 0%,rgba(10,6,8,.42) 55%,rgba(10,6,8,0) 100%),linear-gradient(90deg,rgba(10,6,8,.62) 0%,rgba(10,6,8,0) 48%),radial-gradient(140% 90% at 70% 50%,transparent 55%,rgba(6,4,6,.62) 100%)}
.load .lb{position:absolute;left:0;right:0;height:calc(100*var(--u));background:#000}
.load .lb.top{top:0}.load .lb.bot{bottom:0}
.load .t{opacity:0;transition:opacity 1.4s ease}
.load.f .t{opacity:1}
.load .ttl{position:absolute;left:calc(150*var(--u));top:calc(196*var(--u))}
.load .kick{margin:0 0 calc(30*var(--u));font:300 calc(19*var(--u))/1 "NotoSansTC",sans-serif;letter-spacing:.55em;color:#e08a78;display:flex;align-items:center;gap:calc(22*var(--u))}
.load .kick::before{content:"";width:calc(64*var(--u));height:1px;background:linear-gradient(90deg,transparent,#d9483b)}
.load h1{margin:0;font:900 calc(136*var(--u))/1.08 "NotoSerifTC",serif;letter-spacing:.06em;color:#f7f0e4;text-shadow:0 0 calc(40*var(--u)) rgba(215,58,44,.28),0 calc(4*var(--u)) calc(18*var(--u)) rgba(0,0,0,.65);white-space:nowrap}
.load h1 span{display:inline-block;opacity:0;transform:translateY(calc(18*var(--u)));filter:blur(4px)}
.load.f h1 span{animation:ch 1.6s cubic-bezier(.2,.7,.2,1) forwards;animation-delay:calc(.25s + var(--i)*.11s)}
@keyframes ch{to{opacity:1;transform:none;filter:none}}
.load .sub{margin:calc(30*var(--u)) 0 0;font:500 calc(28*var(--u))/1.25 "NotoSerifTC",serif;letter-spacing:.18em;color:#d6c7bc;opacity:0;animation:none}
.load.f .sub{animation:fu 1.6s ease 1.2s forwards}
@keyframes fu{to{opacity:.92}}
.load .credit{position:absolute;left:calc(150*var(--u));bottom:calc(37*var(--u));font:300 calc(17*var(--u))/1 "NotoSansTC",sans-serif;letter-spacing:.22em;color:rgba(233,224,204,.62)}
.load .credit a{color:inherit;text-decoration:none;border-bottom:1px solid rgba(233,224,204,.28);padding-bottom:calc(4*var(--u));transition:color .3s,border-color .3s;pointer-events:auto}
.load .credit a:hover,.load .credit a:focus-visible{color:#ffd696;border-color:#ffd696}
body.touch .load .credit a{display:inline-block;padding:12px 0}
.load .st{position:absolute;right:calc(110*var(--u));bottom:calc(34*var(--u));display:flex;align-items:center;gap:calc(20*var(--u));font:500 calc(19*var(--u))/1 "NotoSerifTC",serif;letter-spacing:.5em;color:#f3e6c8}
.load .pct{font:400 calc(15*var(--u))/1 "JetBrainsMono",monospace;letter-spacing:.08em;color:rgba(243,230,200,.55);min-width:2.4em;text-align:right}
.load .pct::after{content:"%"}
.load .trk{position:relative;width:calc(300*var(--u));height:1px;background:rgba(243,230,200,.22)}
.load .trk i{position:absolute;inset:0;background:linear-gradient(90deg,rgba(255,214,150,.2),#ffd696);transform-origin:left;transform:scaleX(0);transition:transform .35s ease}
.load .trk::after{content:"";position:absolute;top:50%;right:0;width:calc(5*var(--u));height:calc(5*var(--u));margin:calc(-2.5*var(--u)) calc(-2.5*var(--u)) 0 0;border-radius:50%;background:rgba(243,230,200,.35)}
.load .trk b{position:absolute;top:50%;left:calc(var(--p,0)*100%);width:calc(6*var(--u));height:calc(6*var(--u));margin:calc(-3*var(--u)) 0 0 calc(-3*var(--u));border-radius:50%;background:#fff3d6;box-shadow:0 0 calc(6*var(--u)) #ffd696,0 0 calc(16*var(--u)) #ff9d3c;transition:left .35s ease}
.load .trk .fly{position:absolute;bottom:calc(7*var(--u));left:calc(var(--p,0)*100%);width:calc(76*var(--u));height:calc(34*var(--u));margin-left:calc(-58*var(--u));transition:left .45s cubic-bezier(.3,.7,.3,1);pointer-events:none}
.load .trk .bob{position:absolute;inset:0;animation:bob 1.6s ease-in-out infinite;will-change:transform}
.load .mag{position:absolute;inset:0;filter:drop-shadow(0 0 calc(6*var(--u)) rgba(120,170,255,.55))}
.load .mag svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
.load .mag .w{transform-origin:48% 46%;animation:flap .34s ease-in-out infinite alternate;will-change:transform}
@keyframes flap{from{transform:scaleY(1)}to{transform:scaleY(-.75) translateY(calc(2*var(--u)))}}
@keyframes bob{0%,100%{transform:translateY(0)}50%{transform:translateY(calc(-4*var(--u)))}}
.load.ready .trk .fly{display:none}
@media (prefers-reduced-motion:reduce){.load .mag .w,.load .trk .bob{animation:none}}
.load.ready{cursor:pointer}
.load.ready .pct,.load.ready .trk{display:none}
.load.ready .lbl{animation:br 2.4s ease-in-out infinite}
.load.ready .st::after{content:"";width:calc(46*var(--u));height:1px;background:#ffd696;box-shadow:0 0 calc(10*var(--u)) #ffb35c;animation:fz 2.4s ease-in-out infinite}
@keyframes br{0%,100%{opacity:.55}50%{opacity:1}}
@keyframes fz{0%,100%{transform:translateX(0);opacity:.5}50%{transform:translateX(calc(14*var(--u)));opacity:1}}
@media (prefers-reduced-motion:reduce){.load .art,.load h1 span,.load .sub,.load .lbl,.load .st::after{animation-duration:.01s!important}}
.deck-link{position:absolute;left:0;top:0;display:inline-flex;align-items:center;gap:12px;padding:12px 20px 12px 22px;border-radius:999px;background:rgba(10,14,30,.62);border:1px solid rgba(255,255,255,.34);color:#fff;text-decoration:none;font:600 22px/1.2 "NotoSansTC",sans-serif;backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);box-shadow:0 8px 30px rgba(0,0,0,.28);transition:opacity .25s,background .2s,border-color .2s;white-space:nowrap;will-change:transform,opacity}
.deck-link span{font-weight:500;font-size:18px;color:#c9d6ff}
.deck-link i{font-style:normal;font-size:20px;color:#ffd9a6}
.deck-link:hover{background:rgba(30,40,80,.86);border-color:#ffd9a6}
.deck-link.ref{padding:0;gap:0;width:64px;height:64px;border-radius:14px;background:transparent;border:0;box-shadow:none;backdrop-filter:none;-webkit-backdrop-filter:none;transition:box-shadow .2s}
.deck-link.ref:hover,.deck-link.ref:focus-visible{background:transparent;border:0;box-shadow:0 0 0 2px #2a47cf,0 6px 18px rgba(42,71,207,.22)}
body.touch .deck-link.ref{width:100px;height:100px;border-radius:22px}
.deck-link.site{padding:0;gap:0;border-radius:6px;background:transparent;border:0;box-shadow:none;backdrop-filter:none;-webkit-backdrop-filter:none}
.deck-link.site span{position:absolute;left:12px;right:16px;bottom:10px;height:2px;background:#ffd696;transform:scaleX(0);transform-origin:left;transition:transform .35s ease;box-shadow:0 0 10px rgba(255,180,90,.6)}
.deck-link.site:hover,.deck-link.site:focus-visible{background:transparent;border:0}
.deck-link.site:hover span,.deck-link.site:focus-visible span{transform:scaleX(1)}
body.idle .deck-link{cursor:pointer}
body.still .deck-link{transition:none}
:root{--u:calc(var(--s,1)*1px)}
.cue,.sound-pill{all:unset;box-sizing:border-box;position:absolute;bottom:calc(50*var(--u));transform:translateY(50%);display:flex;align-items:center;height:calc(40*var(--u));cursor:pointer;color:#f3e6c8;font:500 max(12px,calc(19*var(--u)))/1 "NotoSerifTC",serif;letter-spacing:.5em;text-shadow:0 1px 8px rgba(0,0,0,.6);z-index:20;-webkit-tap-highlight-color:transparent}
.cue{right:calc(84*var(--u));height:auto;font-size:max(13px,calc(21*var(--u)));display:grid;grid-template-columns:auto auto;align-items:center;justify-content:end;gap:calc(9*var(--u)) calc(20*var(--u));opacity:0;pointer-events:none;transition:opacity .6s ease,transform .6s ease;transform:translateY(calc(50% + 6*var(--u)))}
.cue.on{opacity:.92;pointer-events:auto;transform:translateY(50%)}
.cue.on:hover{opacity:1}
.cue .sc{display:flex;align-items:baseline;gap:calc(7*var(--u));font:400 max(10px,calc(14*var(--u)))/1 "JetBrainsMono",monospace;letter-spacing:.06em;color:rgba(243,230,200,.5)}
.cue .sc b{font-weight:600;color:#ffd696}
.cue .ticks{display:flex;align-items:flex-end;gap:calc(7*var(--u));height:calc(16*var(--u))}
.cue .ticks b{width:max(2px,calc(4*var(--u)));height:calc(9*var(--u));background:rgba(243,230,200,.3);transition:height .5s,background .5s,box-shadow .5s}
.cue .ticks b.done{background:rgba(243,230,200,.75)}
.cue .ticks b.cur{height:calc(16*var(--u));background:#ffd696;box-shadow:0 0 calc(10*var(--u)) rgba(255,190,110,.8)}
.cue .sep{display:none}
.cue .sc,.cue .lbl{justify-self:start}.cue .ticks,.cue .ar{justify-self:end}
.cue .lbl{transition:color .3s;margin-right:-.5em}
.cue:hover .lbl{color:#ffd696}
.cue .ar{position:relative;width:calc(64*var(--u));height:max(1px,calc(1.5*var(--u)));background:rgba(243,230,200,.32);transition:width .45s cubic-bezier(.2,.7,.2,1);animation:cue-nudge 2.2s ease-in-out infinite}
.cue .ar::after{content:"";position:absolute;right:0;top:0;width:calc(9*var(--u));height:calc(9*var(--u));border-top:1px solid #f3e6c8;border-right:1px solid #f3e6c8;transform:translate(0,-50%) rotate(45deg);transform-origin:center}
.cue .ar i{position:absolute;inset:0;background:#ffd696;box-shadow:0 0 calc(6*var(--u)) #ffb35c,0 0 calc(14*var(--u)) rgba(255,157,60,.6);transform-origin:left;transform:scaleX(0)}
.cue:hover .ar{width:calc(80*var(--u))}
.cue.auto .ar{animation:none}
.cue.auto .ar::after{border-color:#ffd696}
.cue.end{cursor:default}
.cue.end .ar{visibility:hidden}
@keyframes cue-nudge{0%,100%{transform:translateX(0)}50%{transform:translateX(calc(8*var(--u)))}}
.sound-pill{left:calc(110*var(--u));gap:calc(14*var(--u));font-size:max(11px,calc(16*var(--u)));letter-spacing:.4em;opacity:.85;transition:opacity .6s}
.sound-pill svg{width:calc(22*var(--u));height:calc(22*var(--u));flex:none;overflow:visible}
.sound-pill svg path{fill:none;stroke:currentColor;stroke-width:1.4;stroke-linecap:round;stroke-linejoin:round}
.sound-pill .w{transition:opacity .3s}
.sound-pill.off .w{opacity:0}
.sound-pill:hover{color:#ffd696;opacity:1}
.sound-pill.dim{opacity:.4}
.sound-pill.dim:hover{opacity:1}
body.idle .sound-pill.dim{opacity:0}
.burger{--u:calc(var(--s,1)*1px);all:unset;box-sizing:border-box;position:absolute;top:calc(50*var(--u));right:calc(36*var(--u));transform:translateY(-50%);width:calc(44*var(--u));height:calc(44*var(--u));min-width:28px;min-height:28px;display:grid;align-content:center;justify-items:end;gap:calc(6*var(--u));padding:0 calc(10*var(--u));cursor:pointer;opacity:.55;transition:opacity .3s;z-index:33}
.burger i{display:block;height:1px;background:#f3e6c8;transition:transform .4s cubic-bezier(.2,.7,.2,1),width .4s,opacity .3s}
.burger i:nth-child(1){width:calc(24*var(--u))}.burger i:nth-child(2){width:calc(16*var(--u))}.burger i:nth-child(3){width:calc(20*var(--u))}
.burger:hover,.burger:focus-visible,.burger.x{opacity:1}.burger:hover i{width:calc(24*var(--u))}
.burger.x i{width:calc(24*var(--u))}.burger.x i:nth-child(1){transform:translateY(calc(7*var(--u))) rotate(45deg)}.burger.x i:nth-child(2){opacity:0}.burger.x i:nth-child(3){transform:translateY(calc(-7*var(--u))) rotate(-45deg)}
body.idle .burger:not(.x){opacity:0}
.toc{--u:calc(var(--s,1)*1px);position:absolute;inset:0;z-index:32}
.toc button.sc em{white-space:nowrap}
.load.replay{z-index:45}
.toc .bk{position:absolute;inset:0;background:rgba(3,5,16,.5);opacity:0;transition:opacity .4s}
.toc aside{position:absolute;top:0;right:0;bottom:0;width:min(100vw,calc(560*var(--u)));min-width:min(100vw,340px);background:linear-gradient(180deg,rgba(16,10,12,.97),rgba(8,6,8,.98));border-left:1px solid rgba(217,72,59,.28);box-shadow:-30px 0 80px rgba(0,0,0,.55);transform:translateX(102%);transition:transform .45s cubic-bezier(.2,.7,.2,1);display:flex;flex-direction:column;color:#f5eee4;backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px)}
.toc.open .bk{opacity:1}.toc.open aside{transform:none}
.toc header{padding:calc(74*var(--u)) calc(56*var(--u)) calc(26*var(--u));border-bottom:1px solid rgba(232,201,138,.14)}
.toc header p{margin:0 0 calc(14*var(--u));display:flex;align-items:center;gap:calc(16*var(--u));font:300 max(11px,calc(15*var(--u)))/1 "NotoSansTC",sans-serif;letter-spacing:.55em;color:#e8c98a}
.toc header p::before{content:"";width:calc(40*var(--u));height:1px;background:linear-gradient(90deg,transparent,#e8c98a)}
.toc h2{margin:0;font:900 max(20px,calc(36*var(--u)))/1.1 "NotoSerifTC",serif;letter-spacing:.08em}
.toc ol{list-style:none;margin:0;padding:calc(14*var(--u)) 0;overflow:auto;flex:1;scrollbar-width:thin;scrollbar-color:rgba(232,201,138,.3) transparent}
.toc li{position:relative;padding:calc(6*var(--u)) calc(40*var(--u)) calc(6*var(--u)) calc(56*var(--u))}
.toc li.here::before{content:"";position:absolute;left:calc(32*var(--u));top:calc(16*var(--u));bottom:calc(16*var(--u));width:1px;background:#ffd696;box-shadow:0 0 8px #ffb35c}
.toc button{all:unset;box-sizing:border-box;display:flex;align-items:baseline;gap:calc(16*var(--u));width:100%;cursor:pointer;border-radius:4px;transition:background .2s,color .2s}
.toc button.sc{padding:calc(10*var(--u)) calc(12*var(--u))}
.toc button.sc em{font:500 max(11px,calc(15*var(--u)))/1 "JetBrainsMono",monospace;font-style:normal;color:#e8c98a;min-width:2.1em}
.toc button.sc b{display:block;font:600 max(15px,calc(25*var(--u)))/1.25 "NotoSerifTC",serif;letter-spacing:.06em}
.toc button.sc small{display:block;margin-top:calc(5*var(--u));font:300 max(10px,calc(13*var(--u)))/1.2 "NotoSansTC",sans-serif;letter-spacing:.16em;color:rgba(233,224,204,.5)}
.toc button.sl{padding:calc(7*var(--u)) calc(12*var(--u)) calc(9*var(--u)) calc(58*var(--u));align-items:center;color:rgba(233,224,204,.72);font:400 max(12px,calc(17*var(--u)))/1.3 "NotoSansTC",sans-serif}
.toc button.sl em{font-style:normal;flex:none;font:500 max(9px,calc(12*var(--u)))/1 "NotoSansTC",sans-serif;letter-spacing:.2em;color:#9fb4ff;border:1px solid rgba(159,180,255,.45);border-radius:3px;padding:calc(4*var(--u)) calc(6*var(--u)) calc(4*var(--u)) calc(8*var(--u))}
.toc button:hover,.toc button:focus-visible{background:rgba(255,214,150,.08);color:#fff}
.toc button.on{background:rgba(255,214,150,.12)}.toc button.on b,.toc button.sl.on span{color:#ffd696}
.toc footer{display:flex;flex-wrap:wrap;gap:calc(10*var(--u)) calc(22*var(--u));padding:calc(20*var(--u)) calc(56*var(--u)) calc(30*var(--u));border-top:1px solid rgba(232,201,138,.14);font:300 max(10px,calc(13*var(--u)))/1.6 "NotoSansTC",sans-serif;letter-spacing:.08em;color:rgba(233,224,204,.55)}
.toc kbd{display:inline-block;min-width:1.5em;margin-right:.25em;padding:0 .35em;border:1px solid rgba(233,224,204,.3);border-radius:3px;font:500 .95em/1.5 "JetBrainsMono",monospace;text-align:center;color:#f3e6c8}
.toc li.open-row{margin-bottom:calc(6*var(--u));padding-bottom:calc(12*var(--u));border-bottom:1px dashed rgba(232,201,138,.16)}
.toc footer.taps{display:none}
body.touch .toc footer.keys{display:none}body.touch .toc footer.taps{display:flex}.toc footer.taps b{font-weight:500;color:#f3e6c8}
body.touch .burger{min-width:44px;min-height:44px;opacity:.75}body.touch.idle .burger:not(.x){opacity:.5}
body.touch .burger,body.touch .cue,body.touch .sound-pill,body.touch .toc button{touch-action:manipulation;-webkit-tap-highlight-color:transparent}
.burger{right:max(calc(36*var(--u)),env(safe-area-inset-right))}
.cue{right:max(calc(84*var(--u)),calc(env(safe-area-inset-right) + 12px))}
.sound-pill{left:auto;bottom:auto;top:calc(50*var(--u));right:max(calc(96*var(--u)),calc(env(safe-area-inset-right) + 54px));transform:translateY(-50%);flex-direction:row-reverse;z-index:31}
body.touch .sound-pill{min-height:44px}
.toc aside{padding-right:env(safe-area-inset-right);padding-bottom:env(safe-area-inset-bottom)}
.rotate{--bt:max(58px,calc(env(safe-area-inset-top) + 40px));--bb:max(150px,calc(env(safe-area-inset-bottom) + 132px));position:fixed;inset:0;z-index:60;display:none;background:#000;color:#fbf3e2;touch-action:none;overflow:hidden}
.rotate.on{display:block}
.rotate .pic{position:absolute;left:0;right:0;top:var(--bt);bottom:var(--bb);background:#0b1030 66% 30%/cover no-repeat;overflow:hidden}
.rotate .pic::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(6,9,28,.15) 0%,rgba(6,9,28,0) 35%,rgba(6,9,28,.55) 72%,rgba(6,9,28,.9) 100%)}
.rotate .top{position:absolute;left:0;right:0;top:0;height:var(--bt);display:flex;align-items:flex-end;justify-content:space-between;padding:0 22px 14px;box-sizing:border-box;font:500 12px/1 "NotoSerifTC",serif;letter-spacing:.32em;color:rgba(243,236,220,.62)}
.rotate .top b{font-weight:500;color:rgba(232,201,138,.8)}
.rotate .ph{position:absolute;z-index:1;left:50%;top:calc(var(--bt) + 7%);width:min(30vw,132px);aspect-ratio:1;transform:translateX(-50%);filter:drop-shadow(0 2px 10px rgba(0,0,0,.6))}
.rotate svg{width:100%;height:100%;overflow:visible;fill:none;stroke:#fbf3e2;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.rotate .arc,.rotate .tip{stroke:#ffd696;opacity:.85;animation:rarc 3.2s ease-in-out infinite}
.rotate .dev{transform-origin:60px 60px;animation:rdev 3.2s cubic-bezier(.6,0,.2,1) infinite}
.rotate .scr{fill:rgba(255,214,150,.22);stroke:none}
.rotate circle{fill:#fbf3e2;stroke:none}
@keyframes rdev{0%,18%{transform:rotate(0)}48%,82%{transform:rotate(-90deg)}100%{transform:rotate(0)}}
@keyframes rarc{0%,18%{opacity:.2}40%,60%{opacity:.9}100%{opacity:.2}}
.rotate .hd{position:absolute;z-index:1;left:24px;right:24px;bottom:calc(var(--bb) + 26px)}
.rotate .k{margin:0 0 12px;display:flex;align-items:center;gap:12px;font:300 11px/1 "NotoSansTC",sans-serif;letter-spacing:.5em;color:#e8d6ad}
.rotate .k::before{content:"";width:28px;height:1px;background:linear-gradient(90deg,transparent,#e8c98a)}
.rotate h2{margin:0;font:700 clamp(28px,8.6vw,42px)/1.2 "NotoSerifTC",serif;letter-spacing:.04em;text-shadow:0 2px 14px rgba(0,0,0,.6)}
.rotate .bot{position:absolute;left:0;right:0;bottom:0;height:var(--bb);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:0 24px max(0px,env(safe-area-inset-bottom));box-sizing:border-box}
.rotate .s{margin:0;max-width:26em;text-align:center;font:500 14px/1.6 "NotoSansTC",sans-serif;letter-spacing:.02em;color:#f4f1ea;text-shadow:0 1px 6px rgba(0,0,0,.6)}
.rotate button{all:unset;align-self:flex-end;display:flex;align-items:center;gap:14px;padding:10px 0;font:500 14px/1 "NotoSerifTC",serif;letter-spacing:.36em;color:rgba(243,230,200,.78);cursor:pointer;-webkit-tap-highlight-color:transparent}
.rotate button::after{content:"";width:44px;height:1px;background:rgba(243,230,200,.5);box-shadow:inset 0 0 0 0 #ffd696}
.rotate button:active{color:#ffd696}
.lost{position:fixed;inset:0;z-index:70;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:20px;background:rgba(7,10,28,.92);color:#fbf3e2;font:500 17px/1.6 "NotoSansTC",sans-serif;text-align:center;padding:24px}
.lost button{all:unset;padding:12px 26px;border:1px solid #e8c98a;border-radius:999px;color:#ffd696;cursor:pointer}
@media (prefers-reduced-motion:reduce){.rotate .dev,.rotate .arc,.rotate .tip{animation:none}.rotate .dev{transform:rotate(-90deg)}}
@media (prefers-reduced-motion:reduce){.toc aside,.toc .bk{transition:none}}
@media (prefers-reduced-motion:reduce){.cue .ar{animation:none}}
"""
html = f"""<!doctype html>
<html lang="{DECK_LANG}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>{DECK_TITLE}</title>
{OG_TAGS}
<style>{CSS}</style>
</head>
<body>
<canvas id="stage" tabindex="0" aria-label="{DECK_TITLE}"></canvas>
<div id="ui"></div>
<script>{fonts_js}</script>
<script>/* Includes three.js
{lic}
Fonts: Noto Sans TC, Noto Serif TC, JetBrains Mono — SIL Open Font License 1.1 (https://openfontlicense.org) */
{js}</script>
<script>{audio_js}</script>
</body>
</html>
"""
name = f'{DECK_NAME}_v{ver}{"-dev" if dev else ""}.html'
out = DECK / 'build' / name
out.write_text(html, encoding='utf-8')
out_js.unlink()
ext = re.findall(r'(?:src|href)\s*=\s*["\'](?!data:|#|blob:)([^"\']+)', html)
print(f'{out}  {out.stat().st_size/1e6:.2f} MB  assets={len(assets)}  audio={len(audio)}  glyphs={len(text)}  fonts={sum(len(v) for v in fonts.values())/1e6:.2f} MB  ext-refs={ext[:5]}')
