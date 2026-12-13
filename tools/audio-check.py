"""Measure the film's sound (run: npm run audio; judged by tools/audio-budget.mjs against deck.json "audio").
   1. every deck/audio/*.ogg: integrated loudness (LUFS) and true peak, with ffmpeg's EBU R128 meter
   2. the live mix: plays every scene in Chrome beat by beat, records the engine's master bus, and measures each
      scene's loudest 3-second stretch (short-term LUFS) — a stinger or cue stacked too loud shows up here
Needs ffmpeg on PATH. Usage: python -X utf8 -I tools/audio-check.py docs/index.html out.json"""
import asyncio, sys, pathlib, json, re, subprocess, base64, tempfile, shutil
from playwright.async_api import async_playwright

HTML, OUT = pathlib.Path(sys.argv[1]).resolve(), pathlib.Path(sys.argv[2])
ROOT = pathlib.Path(__file__).resolve().parent.parent
AUD = ROOT / 'deck' / 'audio'

def r128(path, ss=None, t=None):
    a = ['ffmpeg', '-nostats'] + (['-ss', str(ss)] if ss is not None else []) + (['-t', str(t)] if t is not None else [])
    o = subprocess.run(a + ['-i', str(path), '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True, encoding='utf-8', errors='replace').stderr
    I = re.findall(r'I:\s*(-?[\d.]+) LUFS', o); P = re.findall(r'Peak:\s*(-?[\d.inf]+) dBFS', o); S = [float(x) for x in re.findall(r'S:\s*(-?[\d.]+)', o)]
    return (float(I[-1]) if I else -99.0), (float(P[-1]) if P and P[-1] != '-inf' else -99.0), S

LIVE = {}
async def live():
    tmp = pathlib.Path(tempfile.mkdtemp()); dst = tmp / 'deck.html'; shutil.copy(HTML, dst)
    async with async_playwright() as pw:
        b = await pw.chromium.launch(channel='chromium', headless=True, args=['--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'])
        pg = await b.new_page(viewport={'width': 1280, 'height': 720})
        await pg.goto(dst.as_uri() + '?quick'); await pg.wait_for_function('window.__deck && __deck.cur >= 0', timeout=180000)
        await pg.wait_for_function('__deck.audio._.E && __deck.audio._.ctx.state === "running"', timeout=30000)
        await pg.evaluate("""(() => { const st = __deck.audio._, d = st.ctx.createMediaStreamDestination(); st.E.master.connect(d);
          const r = new MediaRecorder(d.stream, { mimeType: 'audio/webm;codecs=opus', audioBitsPerSecond: 256000 }); window.__chunks = [];
          r.ondataavailable = (e) => __chunks.push(e.data); r.onstart = () => { window.__recT0 = performance.now() / 1000; }; window.__rec = r; r.start(250); })()""")
        await pg.wait_for_function('window.__recT0 !== undefined')
        sc = await pg.evaluate("__deck.scenes.map(s => ({ id: s.id, d: s.beats.map(b => b.dur) }))")
        now = lambda: pg.evaluate('performance.now() / 1000 - __recT0')
        marks = []
        for i, s in enumerate(sc):
            await pg.evaluate(f'__deck.jump({i}, 0)'); await pg.wait_for_function('!__deck.trans', timeout=15000); a = await now()
            for k, d in enumerate(s['d']):
                if k: await pg.evaluate('__deck.advance()')
                await pg.wait_for_timeout(int(min(d, 5) * 1000) + 500)
            marks.append((s['id'], a, await now()))
            print(f'  played {s["id"]}', file=sys.stderr)
        # cues: reach every 'scene:beat' cue / stinger the way a presenter does, WITH background warm-up muting on
        # (audio.quiet = true), and check the engine actually played the file
        cueList = await pg.evaluate("[...Object.entries(((window.__SFX || {}).cues) || {}), ...Object.entries(((window.__DECK || {}).music || {}).stingers || {}).map(([k, v]) => [v, k])]")
        await pg.evaluate("""(() => { const E = __deck.audio._.E, M = __deck.audio._mus, p = E.play; window.__played = [];
          E.play = (buf, ...a) => { const k = Object.keys(M.buf).find((x) => M.buf[x] === buf); if (k) __played.push(k); return p(buf, ...a); }; })()""")
        cues = []
        for at, key in cueList:
            sid, beat = at.split(':'); beat = int(beat); i = [s['id'] for s in sc].index(sid)
            await pg.evaluate(f'__deck.jump({i}, {beat - 1})'); await pg.wait_for_function('!__deck.trans', timeout=15000)
            await pg.wait_for_function(f'!!__deck.audio._mus.buf["{key}"]', timeout=20000)
            await pg.evaluate('__played.length = 0; __deck.audio.quiet = true'); await pg.evaluate('__deck.advance()'); await pg.wait_for_timeout(400)
            cues.append({'at': at, 'key': key, 'played': key in await pg.evaluate('__played')})
            await pg.evaluate('__deck.audio.quiet = false')
        await pg.evaluate("new Promise(r => { __rec.onstop = r; __rec.stop(); })")
        b64 = await pg.evaluate("(async () => { const b = new Blob(__chunks); const u = new Uint8Array(await b.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); })()")
        err = await pg.evaluate('__deck.audio.stats().error')
        await b.close()
    LIVE['cues'] = cues
    web, wav = tmp / 'mix.webm', tmp / 'mix.wav'; web.write_bytes(base64.b64decode(b64))
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(web), '-ar', '48000', '-ac', '2', str(wav)], capture_output=True)
    scenes = []
    for sid, a, z in marks:
        _, _, S = r128(wav, a, z - a)
        S = [x for x in S[30:] if x > -70]          # skip the first 3 s (the short-term window is still filling)
        scenes.append({'id': sid, 'stMax': max(S) if S else None})
    return scenes, err

def main():
    deck = json.loads((ROOT / 'deck' / 'deck.json').read_text(encoding='utf-8')); mus = deck.get('music') or {}
    sfx = json.loads((AUD / 'sfx.json').read_text(encoding='utf-8')) if (AUD / 'sfx.json').exists() else {}
    skip = set(mus.get('exclude', []))
    files = {}
    for f in sorted(AUD.glob('*.ogg')):
        if f.stem in skip: continue
        I, P, _ = r128(f); files[f.stem] = {'lufs': I, 'peak': P}
    beds = []
    for sid, s in (sfx.get('scenes') or {}).items():
        m = (mus.get('loops') or {}).get(sid, sid)
        if s.get('amb') and m in files: beds.append({'scene': sid, 'music': m, 'amb': s['amb'], 'ambGain': s.get('ambGain', 1)})
    scenes, err = asyncio.run(live())
    rep = {'files': files, 'beds': beds, 'scenes': scenes, 'cues': LIVE.get('cues', []), 'engineError': err,
           'mix': {'music': mus.get('level', 0.8), 'amb': (sfx.get('level') or {}).get('amb', 0.15)}}
    OUT.parent.mkdir(parents=True, exist_ok=True); OUT.write_text(json.dumps(rep, ensure_ascii=False, indent=1), encoding='utf-8')

main()
