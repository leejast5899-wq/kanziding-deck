"""End-to-end checks for the presenter requirements around recap slides (run: npm run e2e).
   1. the outline (☰ / T) lists the title card, every scene and every slide; each slide row lands on that slide
   2. manual mode holds the slide; the "next" cue shows while it holds
   3. autoplay: jumping to a slide lands on it (not skipped) and dwells; K pauses on the slide
   4. ← from the next scene lands on the complete slide; S pressed mid-transition lands on the target's slide
   0. the film's shape, walked with "next" like a presenter: title card → every story beat → that scene's slide →
      next scene … → the finale, in order, nothing skipped
Usage: python -X utf8 -I tools/e2e-slides.py docs/index.html"""
import asyncio, sys, pathlib
from playwright.async_api import async_playwright

HTML = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'docs/index.html').resolve().as_uri()
fails = []
def check(name, ok, detail=''):
    print(('ok   ' if ok else 'FAIL ') + name + (f'  [{detail}]' if detail else '')); (None if ok else fails.append(name))

async def page_pixel(pg, x=0.04, y=0.50):
    import io
    from PIL import Image
    im = Image.open(io.BytesIO(await pg.screenshot())).convert('RGB')
    bg = list(im.getpixel((int(im.width * x), int(im.height * y))))
    bar_l = list(im.getpixel((int(im.width * 0.05), int(im.height * 104 / 1080))))
    bar_r = list(im.getpixel((int(im.width * 0.95), int(im.height * 104 / 1080))))
    return {'bg': bg, 'bar_l': bar_l, 'bar_r': bar_r}

def is_page(px):
    # Support both dark-indigo Kanziding slide (#0B162C + top #38BDF8->#FF9233 band) and legacy cream (#FBF9F4)
    bg, bl, br = px['bg'], px['bar_l'], px['bar_r']
    is_legacy = all(abs(a - b) < 26 for a, b in zip(bg, (251, 249, 244)))
    is_dark_bg = bg[0] < 45 and bg[1] < 65 and 22 <= bg[2] <= 95 and bg[2] > bg[0]
    is_cyan_bar = bl[2] > 170 and bl[1] > 120 and bl[0] < 130
    is_amber_bar = br[0] > 170 and br[1] > 90 and br[2] < 110
    return is_legacy or (is_dark_bg and is_cyan_bar and is_amber_bar)

async def main():
    async with async_playwright() as pw:
        launch_args = ['--ignore-gpu-blocklist', '--mute-audio', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--use-gl=angle', '--use-angle=metal']
        try:
            b = await pw.chromium.launch(channel='chrome', headless=True, args=launch_args)
        except Exception:
            b = await pw.chromium.launch(channel='chromium', headless=True, args=launch_args)
        pg = await b.new_page(viewport={'width': 1600, 'height': 900})
        await pg.goto(HTML + '?quick'); await pg.wait_for_function('window.__deck && __deck.cur >= 0', timeout=120000); await pg.wait_for_timeout(1500)
        await pg.evaluate("__deck.gfx.r.getContext().getContextAttributes()")  # warm
        sc = await pg.evaluate("__deck.scenes.map(s=>({id:s.id, n:s.beats.length, pb:s.beats.findIndex(b=>b.phone)}))")
        slides = [(i, s['pb']) for i, s in enumerate(sc) if s['pb'] >= 0]
        info = lambda: pg.evaluate("[__deck.info().index, __deck.info().beat, !!__deck.trans]")

        # 0. walk the whole film with "next", as a presenter would
        check('title card exists (outline row 00)', await pg.evaluate("typeof __deck.showTitle === 'function'"))
        await pg.evaluate("__deck.jump(0, 0)"); await pg.wait_for_timeout(2500)
        want = [[i, b] for i, s in enumerate(sc) for b in range(s['n'])]
        seen = [(await info())[:2]]
        for _ in range(len(want) + 3):
            if seen[-1] == want[-1]: break
            await pg.evaluate("__deck.advance()"); await pg.wait_for_timeout(350)
            await pg.wait_for_function("!__deck.trans", timeout=15000); await pg.wait_for_timeout(150)
            seen.append((await info())[:2])
        first_bad = next((k for k, (a, b) in enumerate(zip(seen, want)) if a != b), None)
        check('walk: next goes title → story beats → slide → … → finale, in order', seen == want,
              f'{len(seen)}/{len(want)} steps' + ('' if first_bad is None else f', step {first_bad}: got {seen[first_bad]} want {want[first_bad]}'))
        ends = [sc[i]['pb'] == sc[i]['n'] - 1 for i in range(len(sc) - 1)]
        check('walk: every story scene ends on its slide', all(ends), str([sc[i]['id'] for i, e in enumerate(ends) if not e]))

        # 1. outline rows and slide jumps (manual)
        await pg.keyboard.press('t'); await pg.wait_for_timeout(600)
        n_rows = await pg.evaluate("document.querySelectorAll('.toc button[data-i], .toc button[data-title]').length")
        check('outline lists title + scenes + slides', n_rows == 1 + len(sc) + len(slides), f'{n_rows} rows')
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(500)
        bad = []
        for i, pb in slides:
            await pg.keyboard.press('t'); await pg.wait_for_timeout(500)
            await pg.click(f'.toc button[data-i="{i}"][data-b="{pb}"]'); await pg.wait_for_timeout(2600)
            got = await info()
            if got[:2] != [i, pb]: bad.append((sc[i]['id'], got))
        check('every slide row lands on its slide', not bad, str(bad[:3]))

        # 2. manual hold + cue
        i, pb = slides[2]
        await pg.keyboard.press('t'); await pg.wait_for_timeout(500); await pg.click(f'.toc button[data-i="{i}"][data-b="{pb}"]')
        await pg.wait_for_timeout(2400); check('cue shows while the slide holds', await pg.evaluate("!!document.querySelector('.cue.on')"))
        await pg.wait_for_timeout(15000)
        check('manual: still on the slide after 17 s', (await info())[:2] == [i, pb]); check('manual: slide page on screen', is_page(await page_pixel(pg)), str(await page_pixel(pg)))

        # 3. autoplay: jump lands on the slide and dwells; K pauses
        await pg.keyboard.press('a'); await pg.wait_for_timeout(300)
        i, pb = slides[4]
        await pg.keyboard.press('t'); await pg.wait_for_timeout(500); await pg.click(f'.toc button[data-i="{i}"][data-b="{pb}"]')
        await pg.wait_for_timeout(2500)
        check('autoplay: a jump to a slide is not skipped', (await info())[:2] == [i, pb]); check('autoplay: the complete slide is shown', is_page(await page_pixel(pg)))
        await pg.keyboard.press('k'); await pg.wait_for_timeout(14000)
        check('autoplay + K: paused on the slide for 14 s', (await info())[:2] == [i, pb] and is_page(await page_pixel(pg)))
        await pg.keyboard.press('k'); await pg.keyboard.press('a'); await pg.wait_for_timeout(300)   # resume, back to manual

        # 4a. back from the next scene's first beat lands on the complete slide
        i, pb = slides[1]
        await pg.evaluate(f"__deck.jump({i + 1}, 0)"); await pg.wait_for_timeout(2500)
        await pg.keyboard.press('ArrowLeft'); await pg.wait_for_timeout(3500)
        got = await info(); check('← from the next scene lands on the slide', got[:2] == [i, pb] and is_page(await page_pixel(pg)), str(got))
        # 4b. S pressed while a transition into a scene is playing lands on that scene's slide
        i, pb = slides[5]
        await pg.evaluate(f"__deck.jump({i - 1}, __deck.scenes[{i - 1}].beats.length - 1)"); await pg.wait_for_timeout(2500)
        await pg.keyboard.press('ArrowRight'); await pg.wait_for_timeout(150)
        mid = (await info())[2]
        await pg.keyboard.press('s'); await pg.wait_for_timeout(2500)
        got = await info(); check('S during a transition lands on the target slide', got[:2] == [i, pb], f'mid-transition={mid} got={got}')
        await b.close()
    print(f'\n{len(fails)} failed' if fails else '\nall e2e checks passed'); sys.exit(1 if fails else 0)

asyncio.run(main())
