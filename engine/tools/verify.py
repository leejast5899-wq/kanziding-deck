"""Full verification in Playwright's bundled Chromium.
python3 -I tools/verify.py <html> <outdir>
- real boot path (loader, warm-up, UI keys, hash navigation, reload at hash)
- every scene × beat capture + one mid-transition frame per scene boundary
- network requests (must be none outside file:/data:/blob:/about:), console errors, page errors, shader errors
- per-scene GPU frame time"""
import asyncio, json, pathlib, shutil, sys, tempfile, time
from playwright.async_api import async_playwright
from PIL import Image, ImageDraw

html, out = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2]); out.mkdir(parents=True, exist_ok=True)
ARGS = [('--use-angle=d3d11' if sys.platform == 'win32' else '--use-angle=metal'), '--ignore-gpu-blocklist', '--enable-webgl', '--autoplay-policy=no-user-gesture-required']
async def main():
    tmp = pathlib.Path(tempfile.mkdtemp()); dst = tmp / html.name; shutil.copy(html, dst)
    R = {'requests': [], 'console': [], 'pageerrors': [], 'checks': {}, 'perf_ms': {}, 'captures': []}
    async with async_playwright() as pw:
        b = await pw.chromium.launch(channel='chromium', headless=True, args=ARGS)
        ctx = await b.new_context(viewport={'width': 1920, 'height': 1080})
        pg = await ctx.new_page()
        pg.on('request', lambda r: R['requests'].append(r.url[:120]) if not r.url.startswith(('file:', 'data:', 'blob:', 'about:')) else None)
        pg.on('console', lambda m: R['console'].append(m.type + ': ' + m.text[:300]) if m.type == 'error' else None)
        pg.on('pageerror', lambda e: R['pageerrors'].append(str(e)[:300]))
        t0 = time.time(); await pg.goto(dst.as_uri())
        await pg.wait_for_function('window.ready === true', timeout=120000)
        R['checks']['boot_seconds'] = round(time.time() - t0, 1)
        try: await pg.wait_for_function('!document.querySelector(".load")', timeout=4000); R['checks']['loader_removed'] = True   # title card dissolves (1.2 s)
        except Exception: R['checks']['loader_removed'] = False
        R['checks']['gl'] = await pg.evaluate('(()=>{const g=__deck.gfx.gl; const d=g.getExtension("WEBGL_debug_renderer_info"); return {webgl2: g instanceof WebGL2RenderingContext, renderer: d?g.getParameter(d.UNMASKED_RENDERER_WEBGL):"?"}})()')
        await pg.wait_for_timeout(1500); await pg.screenshot(path=str(out / '00_live_start.png'))
        await pg.mouse.click(960, 540)  # unlock audio + advance
        await pg.wait_for_timeout(600)
        R['checks']['audio_running'] = await pg.evaluate('__deck.audio.running ? __deck.audio.running() : null')
        for k, sel in [('n', '.notes'), ('o', '.over'), ('h', '.help')]:
            await pg.keyboard.press(k); await pg.wait_for_timeout(250)
            R['checks'][f'key_{k}'] = await pg.evaluate(f'!!document.querySelector("{sel}")')
            if k == 'o': await pg.screenshot(path=str(out / '00_overview.png')); R['checks']['thumbs'] = await pg.evaluate('[...document.querySelectorAll(".over .th")].filter(e=>e.style.backgroundImage).length')
            await pg.keyboard.press('Escape' if k != 'n' else 'n'); await pg.wait_for_timeout(200)
        R['checks']['overlays_closed'] = await pg.evaluate('!document.querySelector(".over")&&!document.querySelector(".help")&&!document.querySelector(".notes")')
        for _ in range(3): await pg.keyboard.press('ArrowRight'); await pg.wait_for_timeout(700)
        R['checks']['after_3_right'] = await pg.evaluate('__deck.info()')
        await pg.keyboard.press('ArrowLeft'); await pg.wait_for_timeout(700)
        R['checks']['after_left'] = await pg.evaluate('__deck.info()')
        await pg.evaluate('(()=>{const s=[...__deck.scenes].reverse().find(x=>x.beats.length>=3)||__deck.scenes[0]; location.hash="#"+s.id+(s.beats.length>=3?"-3":"")})()'); await pg.wait_for_timeout(2500)
        R['checks']['hash_nav'] = await pg.evaluate('__deck.info()')
        await pg.screenshot(path=str(out / '00_live_hash.png'))
        await pg.reload(); await pg.wait_for_function('window.ready === true', timeout=120000); await pg.wait_for_timeout(1000)
        R['checks']['reload_at_hash'] = await pg.evaluate('__deck.info()')
        scenes = await pg.evaluate('__deck.scenes.map(s=>({id:s.id,title:s.title,beats:s.beats.map(b=>b.dur+(b.delay||0)),notes:(s.notes||[]).length,enter:s.enterWith}))')
        R['scenes'] = scenes
        for si, s in enumerate(scenes):
            for bi, d in enumerate(s['beats']):
                await pg.evaluate(f'__deck.test.seek("{s["id"]}", {bi}, {d + 0.3})')
                f = out / f'{si+1:02d}_{s["id"]}_b{bi}.png'; await pg.screenshot(path=str(f)); R['captures'].append(f.name)
            if si > 0:
                await pg.evaluate(f'__deck.test.trans("{s["id"]}", 0.5)')
                f = out / f'{si+1:02d}_{s["id"]}_T_{s["enter"]}.png'; await pg.screenshot(path=str(f)); R['captures'].append(f.name)
            R['perf_ms'][s['id']] = round(await pg.evaluate(f'__deck.test.perf("{s["id"]}", 20)'), 2)
        R['errors_in_page'] = await pg.evaluate('(window.__errors||[]).slice(0,20)')
        R['shader_errors'] = await pg.evaluate('__deck.gfx.errors.slice(0,10)')
        R['audio_stats'] = await pg.evaluate('__deck.audio.stats ? __deck.audio.stats() : null')
        await b.close()
    # contact sheet
    caps = [out / c for c in R['captures']]; W, H, C = 480, 270, 5; rows = (len(caps) + C - 1) // C
    sheet = Image.new('RGB', (W * C, (H + 22) * rows), '#0c0d12'); d = ImageDraw.Draw(sheet)
    for i, c in enumerate(caps):
        im = Image.open(c).convert('RGB').resize((W, H)); x, y = (i % C) * W, (i // C) * (H + 22); sheet.paste(im, (x, y + 22)); d.text((x + 6, y + 5), c.stem, fill='#ffd27a')
    sheet.save(out / 'contact_sheet.jpg', quality=80)
    fail = bool(R['requests'] or R['console'] or R['pageerrors'] or R['errors_in_page'] or R['shader_errors'])
    R['pass'] = not fail
    (out / 'report.json').write_text(json.dumps(R, ensure_ascii=False, indent=1))
    print(json.dumps({k: R[k] for k in ['pass', 'requests', 'console', 'pageerrors', 'errors_in_page', 'shader_errors', 'checks', 'perf_ms', 'audio_stats']}, ensure_ascii=False, indent=1))
    print('captures', len(caps))
    sys.exit(1 if fail else 0)
asyncio.run(main())
