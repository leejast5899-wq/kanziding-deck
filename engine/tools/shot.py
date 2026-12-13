"""Quick capture: python3 -I tools/shot.py <html> <outdir> <id:beat:t> ... (also 'T:id:p' for a transition frame)"""
import asyncio, sys, json, pathlib, shutil, tempfile
from playwright.async_api import async_playwright
html, outdir, specs = sys.argv[1], pathlib.Path(sys.argv[2]), sys.argv[3:]
outdir.mkdir(parents=True, exist_ok=True)
async def main():
    tmp = pathlib.Path(tempfile.mkdtemp()); dst = tmp / 'deck.html'; shutil.copy(html, dst)
    reqs, cons = [], []
    async with async_playwright() as pw:
        b = await pw.chromium.launch(channel='chromium', headless=True, args=[('--use-angle=d3d11' if sys.platform == 'win32' else '--use-angle=metal'), '--ignore-gpu-blocklist', '--enable-webgl', '--mute-audio'])
        pg = await b.new_page(viewport={'width': 1920, 'height': 1080})
        pg.on('request', lambda r: reqs.append(r.url) if not r.url.startswith(('file:', 'data:', 'blob:', 'about:')) else None)
        pg.on('console', lambda m: cons.append(m.type + ': ' + m.text[:400]) if m.type in ('error', 'warning') else None)
        pg.on('pageerror', lambda e: cons.append('pageerror: ' + str(e)[:400]))
        await pg.goto(dst.as_uri() + '?headless&still')
        await pg.wait_for_function('window.ready === true || (window.__errors && window.__errors.length > 0)', timeout=60000)
        for sp in specs:
            parts = sp.split(':')
            if parts[0] == 'T':
                await pg.evaluate(f'__deck.test.trans("{parts[1]}", {float(parts[2])})'); name = f'T_{parts[1]}_{parts[2]}'
            elif parts[0] == 'P':
                ms = await pg.evaluate(f'__deck.test.perf("{parts[1]}", 20)'); print('perf', parts[1], round(ms, 2), 'ms'); continue
            else:
                await pg.evaluate(f'__deck.test.seek("{parts[0]}", {int(parts[1])}, {float(parts[2])})'); name = f'{parts[0]}_b{parts[1]}_t{parts[2]}'
            await pg.screenshot(path=str(outdir / f'{name}.png'))
        errs = await pg.evaluate('(window.__errors||[]).concat(window.__deck?window.__deck.gfx.errors:[])')
        await b.close()
    print(json.dumps({'requests': reqs, 'console': cons[:20], 'errors': errs[:20]}, ensure_ascii=False, indent=1))
asyncio.run(main())
