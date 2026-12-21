// Scene/beat runtime: timing, transitions, navigation, autoplay, adaptive resolution, warm-up and test hooks.
import * as THREE from 'three';
import { createGfx, createView, Overlay } from './gfx.js';
import { createType } from './text.js';
import { Panel, Stroke, Img } from './shapes.js';
import { clamp, damp, E } from './util.js';
import { assetTexture, createLinks } from './links.js';
import { landing, shouldAdvance, cueState } from './beatclock.js';
import { createCostMeter, decideLevel, percentile, stepDown, readsWait } from './costmeter.js';

export async function createDeck({ canvas, scenes, transitions, audio, qs = new URLSearchParams() }) {
  const headless = qs.has('headless');
  const gfx = createGfx(canvas, { headless });
  gfx.still = qs.has('still');
  const view = createView();
  let ppu = 1;
  const type = createType(() => ppu);
  const mouse = { x: 0, y: 0, tx: 0, ty: 0, px: 960, py: 540, down: false };
  const links = createLinks(view);
  const ctx = {
    THREE, gfx, view, type, audio, mouse, Panel, Stroke, Img, qs,
    text: (t, o) => type.text(t, o), overlay: () => new Overlay(gfx, view),
    sfx: (name, o) => { if (!audio.quiet) audio.hit(name, o); }, cache: {}, deck: null,
    tex: (name, o) => assetTexture(name, o), link: (o) => links.link(o),
  };
  const isMobileDeck = gfx.isMobile;
  const isLowPower = gfx.isLowPower;
  // Post-grade buffers hold already tone-mapped sRGB 0..1 frames: 8-bit RGBA on mobile/iGPU halves bandwidth & VRAM with zero visual loss!
  const postType = isLowPower ? THREE.UnsignedByteType : THREE.HalfFloatType;
  const A = gfx.target({ type: postType }), B = gfx.target({ type: postType }), X = gfx.target({ type: postType });

  class Runtime {
    constructor(def, i) {
      this.def = def; this.i = i; this.inst = null; this.ready = false;
      const n = def.beats.length; const self = this;
      this.s = { t: 0, dt: 0, beat: 0, n, p: new Array(n).fill(0), since: new Array(n).fill(0), enter: 1, exit: 0, dir: 1, mouse, view, q: 1, fired: {},
        at: (b) => self.s.p[b] * def.beats[b].dur,
        k: (b, a, z, ease = E.io3) => ease(clamp((self.s.p[b] * def.beats[b].dur - a) / Math.max(1e-4, z - a))),
        once(key, cond, fn) { if (cond && !this.fired[key] && this.dt > 0 && this.dir > 0) fn(); this.fired[key] = !!cond; },
      };
    }
    async init() {
      if (this.ready) return;
      if (!this._init) this._init = (async () => { gfx.owner = this; try { this.inst = this.def.create(ctx); const r = this.inst.init && this.inst.init(); gfx.owner = null; if (r) await r; } finally { gfx.owner = null; } this.ready = true; })();
      return this._init;
    }
    park(on) { if (!this.ready || headless || this.parked === on) return; this.parked = on; gfx.park(this, on); if (!on && this.inst.resize) this.inst.resize(); }
    reset(beat = 0, done = false) {
      const s = this.s; s.t = 0; s.beat = beat; s.enter = 1; s.exit = 0; s.fired = {};
      for (let b = 0; b < s.n; b++) { s.p[b] = done && b < beat ? 1 : 0; s.since[b] = done && b < beat ? 60 : 0; }
      if (done) this.land(beat);
    }
    // put beat b in its "finished, waiting" state (a recap slide: complete and held) — where jumps and back() land
    land(b) {
      const s = this.s, B = this.def.beats[b]; s.since[b] = landing(B); s.p[b] = Math.min(1, Math.max(0, (s.since[b] - (B.delay || 0)) / B.dur));
    }
    step(dt) {
      const s = this.s, B = this.def.beats; s.dt = dt; s.t += dt;
      for (let b = 0; b < s.n; b++) {
        if (b <= s.beat) { s.since[b] += dt; if (s.since[b] >= (B[b].delay || 0)) s.p[b] = Math.min(1, s.p[b] + dt / B[b].dur * (b < s.beat ? 3 : 1)); }
        else { s.since[b] = 0; s.p[b] = Math.max(0, s.p[b] - dt / B[b].dur * 2.4); }
      }
      this.inst.update(s);
    }
    render(rt) { this.inst.render(rt, this.s); }
  }

  const R = scenes.map((d, i) => new Runtime(d, i));
  const T = {}; for (const k in transitions) T[k] = { def: transitions[k], inst: null };
  const getT = (name) => { const t = T[name] || T.fade; if (!t.inst) { gfx.owner = t; try { t.inst = t.def.create(ctx); } finally { gfx.owner = null; } } if (t.parked) { gfx.park(t, false); t.parked = false; } return t; };
  const SPEED = Math.max(0.25, Math.min(8, +qs.get('speed') || 1));   // ?speed=N: play faster (perf runs only)
  let held = false, cur = -1, tr = null, auto = qs.has('auto'), muted = false, clock = 0, last = 0, blackT = 0, black = 0, paused = false, frozen = false, queued = 0, Q = 1;
  const listeners = {}; const fire = (e, d) => (listeners[e] || []).forEach((f) => f(d));

  const deck = {
    ctx, gfx, view, R, scenes, audio,
    get cur() { return cur; }, get q() { return Q * gfx.q3; }, get trans() { return tr; }, get auto() { return auto; }, get muted() { return muted; },
    on(e, f) { (listeners[e] = listeners[e] || []).push(f); return deck; },
    advance() {
      queued = 0;
      if (tr) { tr.speed = 3.2; queued = 1; return; }
      const r = R[cur];
      if (r.s.beat < r.s.n - 1) { r.s.beat++; r.s.dir = 1; audio.emit('beat', { scene: r.def.id, beat: r.s.beat }); fire('move'); }
      else if (cur < R.length - 1) deck.go(cur + 1, { with: scenes[cur + 1].enterWith || 'fade' });
    },
    back() {
      if (tr) { tr.speed = 3.2; return; }
      const r = R[cur]; r.s.dir = -1;
      if (r.s.beat > 0) { r.s.beat--; r.land(r.s.beat); audio.emit('back', {}); fire('move'); }
      else if (cur > 0) deck.go(cur - 1, { with: scenes[cur].enterWith || 'fade', reverse: true, beat: scenes[cur - 1].beats.length - 1 });
    },
    async go(i, { with: w = 'fade', reverse = false, beat = 0 } = {}) {
      if (i === cur || i < 0 || i >= R.length) return;
      const r = R[i]; await r.init(); r.park(false); r.reset(beat, reverse || beat > 0);
      r.inst.enter && r.inst.enter(r.s);
      const t = getT(w);
      if (cur < 0) { cur = i; fire('move'); settle(); return; }
      tr = { from: cur, to: i, T: t, name: w, p: 0, t: 0, dur: t.def.dur * (reverse ? 0.6 : 1), speed: 1, reverse, linked: w !== 'fade' };
      trScale(true);
      t.inst.start && t.inst.start();
      audio.emit('transition', { name: w, from: scenes[cur].id, to: scenes[i].id, dur: tr.dur, reverse });
      fire('move');
    },
    jump(id, beat = 0) {
      const i = typeof id === 'number' ? id : scenes.findIndex((s) => s.id === id); if (i < 0) return;
      if (tr) finish();                     // mid-transition: complete it first (then a jump into its target scene still lands on `beat`)
      if (i === cur) { R[i].reset(beat, beat > 0); R[i].inst.enter && R[i].inst.enter(R[i].s); fire('move'); return; }
      deck.go(i, { with: 'fade', beat });
    },
    setAuto(v) { auto = v; fire('auto'); },
    // K: pause — autoplay stops advancing and a recap slide stays on screen until resumed
    get held() { return held; }, hold(v) { held = v ?? !held; fire('auto'); return held; },
    // hold the film (time stops, sound off) e.g. while a phone is held upright
    freeze(v) { if (frozen === !!v) return; frozen = !!v; audio.mute(frozen || muted); },
    toggleBlack() { blackT = blackT ? 0 : 1; },
    mute(v) { muted = v ?? !muted; audio.mute(muted); fire('mute'); },
    // advance cue: 'anim' while the beat animates, 'wait' once it is done and waiting for input (or counting down in autoplay)
    cue() {
      if (cur < 0) return { s: 'none', paused: true };
      if (tr) return { s: 'trans', auto, paused: paused || headless };
      const r = R[cur], b = r.def.beats[r.s.beat], since = r.s.since[r.s.beat] || 0;
      const c = cueState(b, since, { auto, held, last: cur === R.length - 1 && r.s.beat === r.s.n - 1 });
      return { s: c.s, auto: auto && !held, held, k: c.k, beat: r.s.beat, n: r.s.n, paused: paused || headless };
    },
    info() { const r = R[tr ? tr.to : cur]; return { scene: r.def.id, index: r.i, beat: r.s.beat, title: r.def.title, notes: (r.def.notes || [])[r.s.beat] || '' }; },
    errors: gfx.errors,
  };
  ctx.deck = deck;

  function finish() {
    if (!tr) return; const { from, to } = tr;
    R[from].s.exit = 0; R[to].s.enter = 1; R[from].inst.exit && R[from].inst.exit(R[from].s);
    cur = to; tr = null; trScale(false); sceneT0 = performance.now(); fire('move'); settle(); if (queued) { queued = 0; deck.advance(); }
  }
  function settle() {
    // far scenes give their buffers back now; on mobile/software park all non-current scenes, on iGPU keep ±1 parked cleanly
    const keepDist = (isMobileDeck || gfx.isSoft) ? 0 : 1;
    R.forEach((r, i) => { if (Math.abs(i - cur) > keepDist) r.park(true); });
    const here = cur; if (!isLowPower) setTimeout(() => { if (tr || cur !== here) return; for (const d of [-1, 1]) { const r = R[cur + d]; if (r) r.park(false); } }, 400);
    for (const k in T) if (k !== 'fade' && T[k].inst && !T[k].parked && k !== (scenes[cur + 1] || {}).enterWith && k !== scenes[cur].enterWith) { gfx.park(T[k], true); T[k].parked = true; }
    if (!headless) {
      if (isLowPower) {
        // Zero-hitch pre-warm on mobile & classroom iGPU: silently init & precompile ONLY the single next scene (cur + 1) when idle,
        // keeping its FBOs parked at 2x2 so VRAM stays flat while eliminating scene-switch GLB/shader freezes!
        const nextR = R[cur + 1];
        if (nextR && !nextR._warm) {
          setTimeout(() => { if (!tr && cur === here && !nextR._warm) warm(nextR, { bg: 'idle' }); }, isMobileDeck ? 900 : 500);
        }
      } else {
        for (const d of [1, 2]) { const r = R[cur + d]; if (r && !r._warm) setTimeout(() => warm(r, { bg: d === 1 ? true : 'idle' }), 250 * d); }
      }
    }
  }
  // compile every program a callback would draw, without drawing: render() is swapped for compileAsync, which uses
  // KHR_parallel_shader_compile where available, so shader compilation no longer freezes the main thread
  async function precompile(fn) {
    const R = gfx.r; if (!R.compileAsync) return; const orig = R.render, jobs = [];
    R.render = (sc, cam) => { try { jobs.push(R.compileAsync(sc, cam).catch(() => {})); } catch { /* compile later */ } };
    links.muted = true; try { fn(); } catch { /* the real warm pass below reports errors */ } finally { R.render = orig; links.muted = false; }
    await Promise.all(jobs);
  }
  // warm = build a scene, compile its programs, draw each beat and its entry transition once (so playback never stalls).
  // Warms run one at a time (a queue) and yield a frame between steps, so they can run in the background while the film
  // plays; a scene that becomes the current/transitioning one mid-warm is left alone (no state reset under the viewer).
  let wq = Promise.resolve();
  const nextFrame = () => new Promise((res) => requestAnimationFrame(() => res()));
  const busy = (r) => r.i === cur || (tr && (tr.to === r.i || tr.from === r.i));
  function warm(r, { bg = false } = {}) {
    if (r._warm) return r._warmP || Promise.resolve(); r._warm = true;
    r._warmP = wq = wq.then(() => doWarm(r, bg)); return r._warmP;
  }
  async function doWarm(r, bg) {
    ev('warm', r.def.id); warming = true;
    const q0 = audio.quiet; audio.quiet = true; let aborted = false; links.muted = true;
    // bg === 'idle': only work while the film is holding still (beat finished, waiting for a click / the autoplay hold)
    const calm = () => { const c = deck.cue(); return c.s === 'wait' || c.s === 'end' || c.s === 'none'; };
    const step = async () => {
      links.muted = false; try { await stepWait(); } finally { links.muted = true; }
    };
    const stepWait = async () => {
      if (bg) await nextFrame();
      if (bg === 'idle') while (!calm()) { await nextFrame(); if (busy(r)) break; }
      if (bg && busy(r)) { aborted = true; throw new Error('busy'); }
    };
    try {
      if (bg && busy(r)) { aborted = true; return; }
      await step(); links.muted = false; await r.init(); links.muted = true; await step(); r.park(false); const s = r.s;
      links.muted = false; await precompile(() => { for (let b = 0; b < s.n; b++) { r.reset(b, true); s.p[b] = 0.5; if (b === 0 && r.inst.enter) r.inst.enter(s); r.step(1e-4); r.render(B); } }); links.muted = true;
      for (let b = 0; b < s.n; b++) { await step(); r.reset(b, true); s.p[b] = 0.5; if (b === 0 && r.inst.enter) r.inst.enter(s); r.step(1e-4); r.render(B); }
      await step(); const t = getT(r.def.enterWith || 'fade'); r.reset(0); s.enter = 0.5; r.step(1e-4); t.inst.start && t.inst.start();
      for (const p of [0.25, 0.5, 0.75]) t.inst.render({ A: B, B, p, out: X, a: r, b: r, sa: s, sb: s, time: 0 });
      // overview thumbnail: reading pixels back stalls the GPU pipeline, so only for up-front (non-background) warms
      if (!r.thumb && !bg) { r.reset(s.n - 1, true); r.step(1e-4); r.render(B); r.thumb = thumb(B); }
    } catch (e) { if (!aborted) console.warn('warm', r.def.id, e && e.message); }
    finally {
      links.muted = false; audio.quiet = q0; warming = false;
      if (aborted) r._warm = false;   // try again later, when it is off screen
      else { r.reset(0); if (bg && cur >= 0 && (isLowPower || Math.abs(r.i - cur) > 1)) r.park(true); }
    }
  }
  const thumbRT = gfx.target({ w: 384, h: 216, type: THREE.UnsignedByteType });
  function thumb(src) {
    gfx.copy(src, thumbRT); const px = new Uint8Array(384 * 216 * 4); gfx.r.readRenderTargetPixels(thumbRT, 0, 0, 384, 216, px);
    const c = document.createElement('canvas'); c.width = 384; c.height = 216; const g = c.getContext('2d'); const im = g.createImageData(384, 216);
    for (let y = 0; y < 216; y++) im.data.set(px.subarray((215 - y) * 384 * 4, (216 - y) * 384 * 4), y * 384 * 4);
    g.putImageData(im, 0, 0); return c.toDataURL('image/jpeg', 0.82);
  }
  // warm the first `upTo` scenes now (the loader waits on this); the rest are warmed by warmRest() in the background
  deck.warmAll = async (progress, { upTo = R.length } = {}) => {
    resize(); const n = Math.min(upTo, R.length);
    for (let i = 0; i < n; i++) {
      await new Promise((r) => setTimeout(r, 0)); await warm(R[i]); gfx.gl.finish(); if (i > 1) R[i].park(true);
      progress && progress((i + 1) / n); await new Promise((r) => requestAnimationFrame(r));
    }
  };
  // background warm, nearest-ahead scene first; never touches the scene on screen
  deck.warmRest = async () => {
    for (;;) {
      const left = R.map((r, i) => i).filter((i) => !R[i]._warm); if (!left.length) return;
      const order = left.filter((i) => !busy(R[i])).sort((a, b) => ((a - cur + R.length) % R.length) - ((b - cur + R.length) % R.length));
      if (!order.length) { await new Promise((res) => setTimeout(res, 800)); continue; }
      const r = R[order[0]];
      await warm(r, { bg: 'idle' }); if (!R[order[0]]._warm) continue;
      await new Promise((res) => setTimeout(res, 120));
    }
  };

  let lastSize = '';
  // snap the 16:9 box to whole CSS pixels at a whole position, so the canvas maps 1:1 onto device pixels (a fractional
  // width like 1566.2 px or a half-pixel offset makes the browser resample the whole frame: broken lines, jagged edges)
  function snapBox() {
    if (headless) return;
    const vw = document.documentElement.clientWidth || innerWidth, vh = document.documentElement.clientHeight || innerHeight;
    let w = Math.floor(Math.min(vw, vh * 16 / 9)), h = Math.floor(w * 9 / 16); if (h > vh) { h = Math.floor(vh); w = Math.floor(h * 16 / 9); }
    const l = Math.floor((vw - w) / 2), t = Math.floor((vh - h) / 2);
    for (const el of [canvas, document.getElementById('ui')]) if (el) Object.assign(el.style, { width: w + 'px', height: h + 'px', left: l + 'px', top: t + 'px', transform: 'none' });
  }
  function resize() {
    snapBox();
    const cw = canvas.clientWidth || innerWidth, ch = canvas.clientHeight || innerHeight;
    const coarse = matchMedia('(pointer:coarse)').matches || /iPhone|iPad|iPod|Android/i.test(navigator.userAgent || '');
    let dpr = Math.min(devicePixelRatio || 1, 2);
    if (qs.get('px')) dpr = +qs.get('px');
    // Split-resolution HD/Retina technique (FSR1/RCAS):
    // - Mobile: 1600x900 2D UI + q3 3D + RCAS
    // - Classroom iGPU / Software PC: Native Full HD 1920x1080 2D UI/text/slides + q3 0.88 3D + RCAS (zero 1440p waste)
    // - High-end discrete GPU / Apple Silicon: up to 2560x1440
    const maxW = coarse ? 1600 : (isLowPower ? 1920 : 2560), maxH = coarse ? 900 : (isLowPower ? 1080 : 1440);
    let W = cw * dpr, H = ch * dpr; const k = Math.min(1, Math.sqrt((maxW * maxH) / (W * H))); W = Math.round(W * k); H = Math.round(H * k);
    const key = W + 'x' + H + '@' + Q; if (key === lastSize) return; lastSize = key;   // nothing changed: don't reallocate targets or re-raster text
    view.resize(W, H); gfx.resize(Math.max(2, Math.round(W * Q)), Math.max(2, Math.round(H * Q)), W, H); ppu = view.scale * Q; view.ppu = ppu; gfx.q = Q; type.refresh();
    for (const r of R) if (r.ready && r.inst.resize) r.inst.resize();
  }
  // adaptive resolution
  // quality levels [3D scale q3, overall scale Q]: lower the 3D scene first (text/UI stay crisp), then everything
  // only the 3D scene scales (text/UI always full resolution): a level change just resizes a viewport — nothing reallocated,
  // nothing re-rasterised, so changing quality mid-scene can't hitch
  // …except on the very weakest GPUs: the last three levels also lower the overall resolution (one-time re-raster)
  const LEVELS = [[1, 1], [0.88, 1], [0.80, 1], [0.74, 1], [0.68, 1]];
  let lv = gfx.isSoft ? 2 : (isLowPower ? 1 : 0), ema = 16, acc = 0, good = 0; const drops = LEVELS.map(() => 0);
  if (lv > 0) gfx.q3 = LEVELS[lv][0];
  const px = (i) => (LEVELS[i][0] * LEVELS[i][1]) ** 2;                      // relative pixel cost of a level
  // remember the level this device settled on, so the next visit starts there instead of re-learning from full quality
  const LVKEY = 'deck.lv8.' + gfx.tier + '.' + (scenes[0] && scenes[0].id) + '.' + innerWidth + 'x' + innerHeight;
  const remember = () => { try { localStorage.setItem(LVKEY, String(lv)); } catch { /* private mode */ } };
  if (!qs.get('lv') && !qs.has('fixq') && !headless) { try { const v = +localStorage.getItem(LVKEY); if (v > 0 && v < LEVELS.length) { lv = v; Q = LEVELS[lv][1]; gfx.q3 = LEVELS[lv][0]; } } catch { /* none */ } }
  if (qs.get('lv')) { lv = Math.min(LEVELS.length - 1, +qs.get('lv') || 0); Q = LEVELS[lv][1]; gfx.q3 = LEVELS[lv][0]; }   // ?lv=N: start at a level (tests)
  // a transition draws two scenes per frame: scale down 3D pass & skip double Bloom on mobile/iGPU so cuts stay silky 60fps
  function trScale(on) {
    if (qs.has('fixq')) return; const base = LEVELS[lv][0];
    ev('trScale', on); if (!on) { gfx.setQ3(base); gfx.lite = false; return; }
    if (isLowPower) { gfx.setQ3(Math.min(base, isMobileDeck ? 0.72 : 0.76)); gfx.lite = true; return; }
    if (!TQ) return;
    const want = 2 * cEma; if (!(want > 10) || readsWait(cEma, lastPeriod)) return;   // a timer that reads the display wait is not a cost
    gfx.setQ3(Math.max(0.68, +(base * Math.sqrt(10 / want)).toFixed(2)));
    gfx.lite = want > 18;                                                    // still heavy: drop bloom for the cut
  }
  const ev = (k, v) => { if (window.__prof) (window.__prof.ev = window.__prof.ev || []).push([Math.round(performance.now()), k, v]); };
  function setLevel(i) { ev('level', i); lv = i; stableN = 0; const [q3, q] = LEVELS[i]; if (q !== Q) { Q = q; gfx.q3 = q3; resize(); } else gfx.setQ3(q3); }
  // Adaptive quality, one decision per ~second of steady playback (costmeter.js decideLevel, unit-tested):
  // lower only when frames are actually dropped and the GPU looks like the cause; raise only when the GPU is
  // measurably light and nothing drops. The display period is measured, so 30/60/120 Hz and Remote Desktop all work.
  const ivs = [];
  function adapt(ms) {
    if (headless || document.hidden || ms > 250 || tr || qs.has('fixq') || warming || performance.now() - sceneT0 < 1500) { ivs.length = 0; return; }
    ivs.push(ms); if (ivs.length < 60) return;
    const period = Math.max(4, percentile(ivs, 0.25)); lastPeriod = period; const jank = ivs.filter((x) => x > period * 1.5).length / ivs.length;
    const cost = TQ ? (meter.ready() ? meter.value() : null) : null; cEma = cost ?? 0; ivs.length = 0;
    if (TQ && cost == null) return;                                       // timer on but no samples yet
    const d = decideLevel({ cost, period, jank }), i = lv;
    if (d === 'down' && i < LEVELS.length - 1) {
      const j = stepDown({ i, cost, period, jank, px: LEVELS.map((_, k) => px(k)) });
      drops[i]++; upN = 0; setLevel(j); return;
    }
    upN = d === 'up' ? upN + 1 : 0;
    if (upN >= 4 && i > 0 && drops[i - 1] < 3) { upN = 0; setLevel(i - 1); return; }
    if (++stableN === 15) remember();                                     // persist a level after ~15 s of steady play
  }
  let upN = 0, lastPeriod = 16.7;
  function tick(dt) {
    clock += dt; const k = damp(6, dt);
    mouse.x += (mouse.tx - mouse.x) * damp(4, dt); mouse.y += (mouse.ty - mouse.y) * damp(4, dt); black += (blackT - black) * k;
    if (tr) {
      tr.t += dt * tr.speed; tr.p = clamp(tr.t / tr.dur);
      const a = R[tr.from], b = R[tr.to], pp = tr.reverse ? 1 - tr.p : tr.p, first = tr.reverse ? b : a, second = tr.reverse ? a : b;
      first.s.exit = tr.linked ? pp : 0; second.s.enter = tr.linked ? pp : 1; a.s.q = b.s.q = Q; a.step(dt); b.step(dt);
      if (tr.p >= 1) finish();
    } else if (cur >= 0) {
      const r = R[cur]; r.s.q = Q; r.step(dt);
      if (auto) { const b = r.def.beats[r.s.beat]; if (shouldAdvance(b, r.s.since[r.s.beat], { auto, held })) { if (cur === R.length - 1 && r.s.beat === r.s.n - 1) deck.setAuto(false); else deck.advance(); } }
    }
    audio.update(dt, { scene: cur >= 0 ? scenes[tr ? tr.to : cur].id : '', beat: cur >= 0 ? R[tr ? tr.to : cur].s.beat : 0 });
  }
  function frame() {
    if (cur < 0) return; let out = A;
    if (tr) {
      const a = R[tr.from], b = R[tr.to], rev = tr.reverse, first = rev ? b : a, second = rev ? a : b;
      first.render(A); second.render(B);
      tr.T.inst.render({ A, B, p: rev ? 1 - tr.p : tr.p, out: X, a: first, b: second, sa: first.s, sb: second.s, time: clock }); out = X;
    } else R[cur].render(A);
    gfx.present(out, clock, black);
    links.apply();
  }
  // Frame cost = max(CPU time of tick + draw calls, GPU time from EXT_disjoint_timer_query_webgl2). Where the timer exists
  // (desktop Chrome/Edge/Firefox) the adaptive resolution follows the real cost, so a 30 Hz display (Remote Desktop) or a
  // 120 Hz one never fools it; elsewhere (Safari) it falls back to frame intervals (adapt()).
  // ?prof also keeps every frame [t, cpu, gpu, tag, Q] in window.__prof for tools/perf.py.
  const TQ = headless ? null : gfx.gl.getExtension('EXT_disjoint_timer_query_webgl2');
  const PROF = qs.has('prof') ? { f: [], ext: TQ } : null; if (PROF) window.__prof = PROF;
  // ?prof=parts: GPU time split into scene geometry (gfx.draw) and post (gfx.post); the frame-level query is off in this mode
  const PARTS = PROF && TQ && qs.get('prof') === 'parts' ? { draw: 0, post: 0, rows: [], pend: [] } : null;
  if (PARTS) { PROF.parts = PARTS.rows;
    const wrap = (name) => { const f = gfx[name]; gfx[name] = (...a) => { const gl = gfx.gl, q = gl.createQuery(); gl.beginQuery(TQ.TIME_ELAPSED_EXT, q); f(...a); gl.endQuery(TQ.TIME_ELAPSED_EXT); PARTS.pend.push([q, name, PARTS.cur]); }; };
    wrap('draw'); wrap('post'); }
  let pend = [], cEma = 0, cN = 0, cGood = 0, stableN = 0, sceneT0 = 0, warming = false;
  const meter = createCostMeter();
  function measure(t, c0, q) {
    const gl = gfx.gl; if (q) gl.endQuery(TQ.TIME_ELAPSED_EXT);
    const cpu = performance.now() - c0;
    const rec = PROF ? [Math.round(t), +cpu.toFixed(2), null, tr ? 'T:' + scenes[tr.from].id + '>' + scenes[tr.to].id : cur >= 0 ? scenes[cur].id + ':' + R[cur].s.beat : '-', +(Q * gfx.q3).toFixed(2)] : null;
    if (rec) PROF.f.push(rec);
    if (q) pend.push([q, cpu, rec, !!tr]);
    if (!TQ) return;
    pend = pend.filter(([qq, c, r, inTr]) => {
      if (!gl.getQueryParameter(qq, gl.QUERY_RESULT_AVAILABLE)) return true;
      const ok = !gl.getParameter(TQ.GPU_DISJOINT_EXT), g = ok ? gl.getQueryParameter(qq, gl.QUERY_RESULT) / 1e6 : 0; gl.deleteQuery(qq);
      if (ok && r) r[2] = +g.toFixed(2);
      if (ok && !inTr) adaptCost(Math.max(c, g));
      return false;
    });
    if (pend.length > 30) { for (const [qq] of pend) gl.deleteQuery(qq); pend = []; }   // driver never answers: stop queueing
  }
  // budget: keep frames under ~12 ms (60 Hz with headroom); step down fast when over, step up slowly when well under
  function adaptCost(c) {   // GPU/CPU cost samples feed the robust meter; decisions happen in adapt()
    if (headless || document.hidden || qs.has('fixq')) return;
    if (warming || performance.now() - sceneT0 < 1500) { meter.reset(); return; }
    meter.push(c);
  }
  function loop(t) {
    requestAnimationFrame(loop); if (paused || frozen) { last = t; return; }
    const ms = t - last; last = t;
    if (PARTS) { PARTS.cur = { t: Math.round(t), tag: tr ? 'T:' + scenes[tr.from].id + '>' + scenes[tr.to].id : cur >= 0 ? scenes[cur].id + ':' + R[cur].s.beat : '-', draw: 0, post: 0 }; PARTS.rows.push(PARTS.cur);
      const gl = gfx.gl; PARTS.pend = PARTS.pend.filter(([qq, n, row]) => { if (!gl.getQueryParameter(qq, gl.QUERY_RESULT_AVAILABLE)) return true; row[n] += gl.getQueryParameter(qq, gl.QUERY_RESULT) / 1e6; gl.deleteQuery(qq); return false; }); }
    const c0 = performance.now(), q = TQ && !document.hidden && !PARTS ? gfx.gl.createQuery() : null; if (q) gfx.gl.beginQuery(TQ.TIME_ELAPSED_EXT, q);
    adapt(ms); tick(Math.min(0.05, Math.max(0, ms / 1000)) * SPEED); frame();
    measure(t, c0, q);
  }
  if (!headless) {
    addEventListener('resize', resize);
    const pos = (e) => { const b = canvas.getBoundingClientRect(); const x = (e.clientX - b.left) / b.width * 2 - 1, y = 1 - (e.clientY - b.top) / b.height * 2; return [x, y, ...view.fromClip(x, y)]; };
    addEventListener('pointermove', (e) => { const [x, y, px, py] = pos(e); mouse.tx = x; mouse.ty = y; mouse.px = px; mouse.py = py; });
    let sx = 0, sy = 0, st = 0, ptype = 'mouse';
    canvas.addEventListener('pointerdown', (e) => { ptype = e.pointerType || 'mouse'; mouse.down = true; sx = e.clientX; sy = e.clientY; st = performance.now(); audio.unlock(); });
    canvas.addEventListener('pointerup', (e) => {
      mouse.down = false; const dx = e.clientX - sx, dy = e.clientY - sy;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) { dx < 0 ? deck.advance() : deck.back(); return; }
      if (Math.abs(dx) < 12 && Math.abs(dy) < 12 && performance.now() - st < 600 && e.button !== 2) deck.advance();
    });
    canvas.addEventListener('contextmenu', (e) => { e.preventDefault(); if (ptype === 'mouse') deck.back(); });   // a long-press on touch is not 'back'
  }
  deck.start = async (id, beat = 0) => {
    resize(); const i = Math.max(0, scenes.findIndex((s) => s.id === id));
    const r = R[i]; await r.init(); r.park(false); r.reset(beat, beat > 0); r.inst.enter && r.inst.enter(r.s); cur = i; fire('move'); settle();
    if (!headless) { last = performance.now(); requestAnimationFrame(loop); }
  };
  // deterministic hooks for verification
  deck.test = {
    resize,
    async seek(id, beat, t = 99, { mx = 0, my = 0 } = {}) {
      paused = true; const i = scenes.findIndex((s) => s.id === id), r = R[i]; await r.init(); r.park(false); tr = null; cur = i;
      r.reset(0); r.s.enter = 1; mouse.x = mouse.tx = mx; mouse.y = mouse.ty = my; r.inst.enter && r.inst.enter(r.s);
      const h = 1 / 60;
      for (let b = 0; b <= beat; b++) { r.s.beat = b; const B0 = r.def.beats[b]; const dur = b < beat ? (B0.delay || 0) + B0.dur + 0.5 : t; for (let x = 0; x < dur; x += h) { clock += h; r.step(Math.min(h, dur - x)); } }
      frame();
    },
    async trans(id, p) {
      paused = true; const i = scenes.findIndex((s) => s.id === id); const a = R[i - 1], b = R[i];
      await a.init(); await b.init(); a.park(false); b.park(false);
      await deck.test.seek(scenes[i - 1].id, a.s.n - 1, a.def.beats[a.s.n - 1].dur + 0.5); cur = i - 1;
      const w = b.def.enterWith || 'fade', t = getT(w); b.reset(0); b.inst.enter && b.inst.enter(b.s);
      tr = { from: i - 1, to: i, T: t, name: w, p: 0, t: 0, dur: t.def.dur, speed: 1, reverse: false, linked: w !== 'fade' }; t.inst.start && t.inst.start();
      const h = 1 / 60; while (tr && tr.p < p - 1e-6) tick(Math.min(h, (p - tr.p) * tr.dur + 1e-5));
      frame(); tr = null;
    },
    perf(id, n = 30) { const i = scenes.findIndex((s) => s.id === id); return gfx.time(() => { R[i].s.t += 1 / 60; R[i].render(A); gfx.present(A, 0, 0); }, n); },
    resume() { paused = false; last = performance.now(); },
  };
  return deck;
}
