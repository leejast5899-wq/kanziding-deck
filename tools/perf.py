"""Frame-smoothness benchmark: plays the whole film in a real Chrome and records every frame.
Usage: python -I tools/perf.py docs/index.html [--profile gpu|igpu|cpu4] [--speed 3] [--out perf.json]
  gpu   headed Chrome on the default (discrete) GPU
  igpu  Chrome forced onto the low-power (integrated) GPU — here a 2-CU AMD Radeon, weaker than most laptops: a worst case
  cpu4  headed + 4x CPU throttling (main-thread bound devices: phones, old laptops)
The deck is loaded with ?prof: every frame records its CPU time (JS + draw calls) and its GPU time (timer query), which do not
depend on the display refresh (Remote Desktop runs at ~32 Hz). cost = max(cpu, gpu); budget 16.7 ms (60 Hz).
Metrics: dropped frames (interval > 1.5× the measured display interval) and the worst gap — what the audience sees;
per scene/beat: frame-time p50/p95/p99/max, janky frames (>33 ms = at least one dropped frame at 60 Hz),
hitches (>50 ms), long tasks (main thread blocked >50 ms), and the adaptive render scale the deck settled on."""
import asyncio, sys, json, pathlib, argparse
from playwright.async_api import async_playwright

ap = argparse.ArgumentParser(); ap.add_argument('html'); ap.add_argument('--profile', default='gpu'); ap.add_argument('--speed', type=float, default=3)
ap.add_argument('--out', default=''); ap.add_argument('--save', action='store_true'); ap.add_argument('--fixq', action='store_true'); ap.add_argument('--w', type=int, default=1920); ap.add_argument('--h', type=int, default=1080)
A = ap.parse_args()
PROBE = """
window.__P = { f: [], lt: [] };
try { new PerformanceObserver((l) => { for (const e of l.getEntries()) __P.lt.push([Math.round(e.startTime), Math.round(e.duration)]); }).observe({ type: 'longtask', buffered: true }); } catch {}
let last = 0;
(function f(t) { requestAnimationFrame(f); const d = window.__deck; if (!d || d.cur < 0) { last = t; return; }
  const dt = t - last; last = t; const i = d.info(), tr = d.trans;
  __P.f.push([Math.round(t), +dt.toFixed(2), tr ? 'T:' + d.scenes[tr.from].id + '>' + d.scenes[tr.to].id : i.scene + ':' + i.beat, d.q]); })(0);
"""
def pct(a, p): a = sorted(a); return a[min(len(a) - 1, int(len(a) * p))] if a else 0
def stats(ds):
    return {'n': len(ds), 'p50': round(pct(ds, .5), 1), 'p95': round(pct(ds, .95), 1), 'p99': round(pct(ds, .99), 1), 'max': round(max(ds) if ds else 0, 1),
            'over16': round(100 * sum(d > 16.7 for d in ds) / max(1, len(ds)), 1), 'jank': sum(d > 33.4 for d in ds), 'hitch': sum(d > 50 for d in ds)}
async def main():
    async with async_playwright() as pw:
        headless = False
        b = await pw.chromium.launch(channel='chromium', headless=headless, args=['--ignore-gpu-blocklist', '--mute-audio', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-features=CalculateNativeWinOcclusion', '--disable-backgrounding-occluded-windows'] + (['--use-angle=d3d11', '--force_low_power_gpu'] if A.profile == 'igpu' else []))
        pg = await b.new_page(viewport={'width': A.w, 'height': A.h})
        if A.profile == 'cpu4': cdp = await pg.context.new_cdp_session(pg); await cdp.send('Emulation.setCPUThrottlingRate', {'rate': 4})
        await pg.add_init_script(PROBE)
        url = pathlib.Path(A.html).resolve().as_uri() + f'?auto&prof&speed={A.speed}' + ('&fixq' if A.fixq else '')
        await pg.goto(url)
        # autoplay starts by itself; wait until the last scene's last beat is reached (autoplay switches itself off there)
        await pg.wait_for_function('window.__deck && __deck.cur >= 0', timeout=180000)
        gl = await pg.evaluate("(()=>{const g=__deck.gfx.r.getContext(), e=g.getExtension('WEBGL_debug_renderer_info'); return e?g.getParameter(e.UNMASKED_RENDERER_WEBGL):''})()")
        await pg.wait_for_function('__deck.cur === __deck.scenes.length - 1 && !__deck.auto', timeout=1800000, polling=1000)
        P = await pg.evaluate('({lt: __P.lt, f: __prof.f})'); await b.close()
    F = [x for x in P['f'][5:] if x[3] != '-']
    # frame intervals (what the audience sees): a frame is dropped when its interval > 1.5 × the display's own interval
    for k in range(len(F)): F[k] = list(F[k]) + [F[k][0] - F[k - 1][0] if k else 0]
    ivs = [x[5] for x in F[1:] if 0 < x[5] < 1000]; med = pct(ivs, .5) if ivs else 16.7
    def jank(rows): r = [x for x in rows if 0 < x[5] < 1000]; return round(100 * sum(x[5] > 1.5 * med for x in r) / max(1, len(r)), 2)
    def cost(x): return max(x[1], x[2] or 0)
    def st(rows):
        c = [cost(x) for x in rows]; g = [x[2] for x in rows if x[2] is not None]; u = [x[1] for x in rows]
        return {'n': len(rows), 'cost_p50': round(pct(c, .5), 2), 'cost_p95': round(pct(c, .95), 2), 'cost_p99': round(pct(c, .99), 2), 'cost_max': round(max(c, default=0), 1),
                'gpu_p95': round(pct(g, .95), 2), 'cpu_p95': round(pct(u, .95), 2), 'over_budget': sum(v > 16.7 for v in c), 'jank_pct': jank(rows)}
    by, beats = {}, {}
    for x in F:
        by.setdefault('transitions' if x[3].startswith('T:') else x[3].split(':')[0], []).append(x); beats.setdefault(x[3], []).append(x)
    lt = P['lt']
    rep = {'profile': A.profile, 'gpu': gl, 'speed': A.speed, 'overall': st(F),
           'frames': {'n': len(ivs), 'interval_median': round(med, 2), 'jank': sum(x > 1.5 * med for x in ivs), 'jank_pct': jank(F), 'worst_interval': round(max(ivs, default=0), 1)},
           'longtasks': {'n': len(lt), 'total_ms': sum(d for _, d in lt), 'max': max((d for _, d in lt), default=0), 'list': lt[:40]},
           'longtasks_playback': (lambda L: {'n': len(L), 'total_ms': sum(d for _, d in L), 'max': max((d for _, d in L), default=0), 'list': L[:40]})([x for x in lt if F and x[0] >= F[0][0]]),
           'render_scale_min': min((x[4] for x in F), default=1), 'scenes': {k: st(v) for k, v in by.items()},
           'worst_beats_gpu_p95': sorted(((st(v)['gpu_p95'], k) for k, v in beats.items() if len(v) > 10), reverse=True)[:10]}
    print(json.dumps({k: rep[k] for k in rep if k != 'scenes'}, ensure_ascii=False, indent=1)[:3000])
    if A.out: pathlib.Path(A.out).write_text(json.dumps(rep, ensure_ascii=False, indent=1), encoding='utf8')
    if A.save:   # refresh the committed baseline perf/<profile>.json (judged by test/perf-budget.test.mjs)
        base = pathlib.Path(__file__).resolve().parent.parent / 'perf' / f'{A.profile}.json'; base.parent.mkdir(exist_ok=True)
        base.write_text(json.dumps({k: v for k, v in rep.items()}, ensure_ascii=False, indent=1), encoding='utf8'); print('saved', base)
asyncio.run(main())
