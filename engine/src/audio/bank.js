// Every sound in the deck, synthesized at load time into AudioBuffers by a sliced background scheduler.
import { TAU, rng, bufs, SVF, partial, sweep, noise, noiseG, grains, finish, padsynth, pluck, impulse, smooth, lerp, clamp } from './dsp.js';

export const R0 = 146.832; // D3: the one key of the whole score
const SR = 48000;
const PENTA = [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3];
const sinEnv = (u, p = 1) => Math.pow(Math.sin(Math.PI * clamp(u)), 2 * p);

// base frequency of each looped pad (playbackRate = wanted / base)
export const PADF = { strings: R0, warm: R0 / 2, choir: R0, glass: R0 * 4, air: R0 * 2, pink: 1, brown: 1, wind: 1 };

const PADS = {
  strings: () => padsynth({ f0: R0, seed: 101, bw: 22, parts: Array.from({ length: 36 }, (_, i) => { const h = i + 1, f = h * R0; return [h, Math.pow(h, -1.1) * (1 + 0.8 * Math.exp(-(((f - 520) / 250) ** 2)) + 0.4 * Math.exp(-(((f - 1400) / 420) ** 2))) / (1 + (f / 3800) ** 2), 18 + h * 0.6]; }) }),
  warm: () => padsynth({ f0: R0 / 2, seed: 102, bw: 16, mono: 140, parts: Array.from({ length: 18 }, (_, i) => { const h = i + 1; return [h, Math.pow(h, -1.7) / (1 + (h * R0 / 2 / 1400) ** 2), 14]; }) }),
  choir: () => { const F = (f) => Math.exp(-(((f - 720) / 170) ** 2)) + 0.5 * Math.exp(-(((f - 1150) / 220) ** 2)) + 0.15 * Math.exp(-(((f - 2600) / 400) ** 2)) + 0.02;
    return padsynth({ f0: R0, seed: 103, bw: 34, parts: Array.from({ length: 28 }, (_, i) => { const h = i + 1; return [h, F(h * R0) / Math.pow(h, 0.4), 30 + h]; }), noiseFn: (f) => (f > 400 && f < 5000 ? 0.0012 * Math.exp(-(((f - 2300) / 1400) ** 2)) : 0) }); },
  glass: () => padsynth({ f0: R0 * 4, seed: 104, mono: 60, parts: [[1, 1, 5], [2, 0.14, 7], [2.76, 0.09, 9], [5.4, 0.03, 12], [0.5, 0.04, 4]] }),
  air: () => padsynth({ f0: R0 * 2, seed: 105, parts: [[1, 1, 60], [1.5, 0.5, 80], [2, 0.4, 90], [3, 0.2, 110], [4, 0.12, 130]], noiseFn: (f) => 0.006 * Math.exp(-(((f - 1100) / 900) ** 2)) }),
  pink: () => padsynth({ f0: 1, seed: 106, N: 1 << 18, mono: 60, noiseFn: (f) => (f < 20 ? 0 : 1 / Math.sqrt(f)) }),
  brown: () => padsynth({ f0: 1, seed: 107, N: 1 << 18, mono: 60, noiseFn: (f) => (f < 25 ? 0 : 1 / f) }),
  wind: () => padsynth({ f0: 1, seed: 108, N: 1 << 18, mono: 80, noiseFn: (f) => (f < 40 ? 0 : (1 / (1 + ((f - 520) / 380) ** 2) + 0.15 / (1 + ((f - 1800) / 900) ** 2)) / Math.sqrt(f)) }),
};

const bellParts = [[0.5, 0.35, 3.2], [1, 1, 2.8], [1.2, 0.28, 2.0], [1.5, 0.22, 1.8], [2, 0.38, 1.5], [2.5, 0.14, 1.0], [3, 0.1, 0.8], [4.2, 0.07, 0.5]];
const glassParts = [[1, 1, 0.9], [2.32, 0.4, 0.4], [4.25, 0.18, 0.2], [6.63, 0.08, 0.1]];

// name: [variants, peak, generator(v, rnd)]
const HITS = {
  whoosh: [3, 0.9, function* (v, r) {
    const [L, Rr] = bufs(1.0, 2), pk = 0.42 + r() * 0.12;
    const shape = (u) => (u < pk ? smooth(u / pk) : smooth((1 - u) / (1 - pk)));
    const fq = (u) => 280 + 1700 * Math.pow(shape(u), 1.5) * (u < pk ? 1 : 0.8) + 180 * u, env = (u) => shape(u) ** 2;
    yield* noiseG(L, SR, r, 0, 0.98, 'bp', fq, 0.8, (u) => env(u) * (1.2 - 0.8 * u)); yield;
    yield* noiseG(Rr, SR, r, 0.012, 0.96, 'bp', (u) => fq(u) * 1.06, 0.8, (u) => env(u) * (0.5 + 0.8 * u)); yield;
    for (const c of [L, Rr]) { yield* noiseG(c, SR, r, 0, 0.98, 'lp', (u) => 150 + 180 * env(u), 0.7, (u) => env(u) * 0.6); yield; }
    return finish([L, Rr], 1);
  }],
  tick: [4, 0.5, (v, r) => { const [b] = bufs(0.08); partial(b, SR, 2300 * (1 + r() * 0.06), 0.5, 0.02, { attack: 4e-4 }); partial(b, SR, 3800 * (1 + r() * 0.05), 0.25, 0.012); partial(b, SR, 980, 0.3, 0.028, { attack: 8e-4 }); noise(b, SR, r, 0, 0.003, 'lp', () => 5000, 0.7, (u) => 0.5 * (1 - u)); return finish([b], 1); }],
  click: [3, 0.55, (v, r) => { const [b] = bufs(0.1); partial(b, SR, 1250 + r() * 70, 0.5, 0.028, { attack: 8e-4 }); partial(b, SR, 560, 0.45, 0.035, { attack: 1e-3 }); noise(b, SR, r, 0, 0.006, 'lp', () => 4200, 0.7, (u) => 0.4 * (1 - u)); noise(b, SR, r, 0.05, 0.004, 'bp', () => 2600, 1, (u) => 0.2 * (1 - u)); return finish([b], 1); }],
  chime: [3, 0.7, function* (v, r) { const [L, Rr] = bufs(2.0, 2), f = R0 * 8 * [1, 9 / 8, 5 / 4][v];
    for (const [c, d] of [[L, 1], [Rr, 1.0015]]) { for (const [k, a, dc] of [[1, 1, 1.4], [2.76, 0.35, 0.6], [5.4, 0.15, 0.3], [8.93, 0.06, 0.15]]) partial(c, SR, f * k * d, a, dc, { attack: 2e-3, phase: r() }); yield; }
    return finish([L, Rr], 1, { fade: 0.2 }); }],
  bell: [3, 0.75, function* (v, r) { const [L, Rr] = bufs(4.0, 2), f = R0 * 4 * [1, 5 / 4, 3 / 2][v];
    for (const [k, a, d] of bellParts) { for (const [c, dt] of [[L, 1], [Rr, 1.0012]]) partial(c, SR, f * k * dt * (1 + (r() - 0.5) * 8e-4), a, d, { attack: 3e-3, phase: r() * 0.6 }); yield; }
    return finish([L, Rr], 1, { fade: 0.4 }); }],
  shimmer: [2, 0.6, function* (v, r) { const [L, Rr] = bufs(2.4, 2);
    for (let i = 0; i < 44; i++) { const f = R0 * PENTA[Math.floor(r() * 5)] * (r() < 0.6 ? 8 : 16), at = Math.pow(r(), 1.4) * 1.25, a = (0.2 + r() * 0.5) * (700 / (f + 400)), p = r();
      partial(L, SR, f * (1 + (r() - 0.5) * 2e-3), a * (1 - p), 0.5 + r() * 0.6, { at, attack: 6e-3, phase: r() * 6 }); partial(Rr, SR, f * (1 + (r() - 0.5) * 2e-3), a * p, 0.5 + r() * 0.6, { at, attack: 6e-3, phase: r() * 6 }); if (i % 3 === 2) yield; }
    return finish([L, Rr], 1, { fade: 0.3 }); }],
  rise: [2, 0.55, function* (v, r) { const [L, Rr] = bufs(1.0, 2), oct = (u) => Math.pow(2, smooth(u));
    for (const [k, a] of [[2, 0.6], [2.5, 0.5], [3, 0.4], [4, 0.16]]) { for (const [c, d] of [[L, 0.9985], [Rr, 1.0015]]) sweep(c, SR, 0, 0.95, (u) => R0 * k * d * oct(u), (u) => a * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.75)), 2), r() * 6); yield; }
    yield; for (const c of [L, Rr]) { yield* noiseG(c, SR, r, 0, 0.95, 'bp', (u) => 500 + 2500 * u, 1, (u) => 0.05 * sinEnv(u)); yield; }
    return finish([L, Rr], 1, { fade: 0.05 }); }],
  riser: [1, 0.6, function* (v, r) { const [L, Rr] = bufs(2.6, 2);
    for (const [c, d] of [[L, 1], [Rr, 1.004]]) { for (let s = 0; s < 4; s++) { sweep(c, SR, 0, 2.5, (u) => R0 * 0.5 * d * Math.pow(2, (s + u * 1.2) % 4), (u) => { const q = ((s + u * 1.2) % 4) / 4; return 0.2 * Math.sin(Math.PI * q) ** 2 * Math.pow(u, 1.7) * (u > 0.97 ? (1 - u) / 0.03 : 1); }); yield; }
      yield* noiseG(c, SR, r, 0, 2.5, 'bp', (u) => 300 * Math.pow(18, u), 1.1, (u) => 0.22 * Math.pow(u, 2.3) * (u > 0.97 ? (1 - u) / 0.03 : 1)); yield; }
    return finish([L, Rr], 1); }],
  thud: [3, 0.8, (v, r) => { const [b] = bufs(0.6); sweep(b, SR, 0, 0.5, (u) => 44 + 46 * Math.exp(-u * 14), (u) => Math.exp(-u * 6) * Math.min(1, u * 90)); partial(b, SR, 118 + r() * 12, 0.4, 0.16, { attack: 3e-3 }); partial(b, SR, 205 + r() * 20, 0.2, 0.09, { attack: 2e-3 }); noise(b, SR, r, 0, 0.07, 'lp', (u) => lerp(1400, 200, u), 0.7, (u) => 0.5 * Math.exp(-u * 4)); return finish([b], 1); }],
  sub: [1, 0.5, function* (v, r) { const [b] = bufs(2); sweep(b, SR, 0, 1.95, () => R0 / 4, (u) => Math.sin(Math.PI * Math.pow(u, 0.55)) ** 2); yield; sweep(b, SR, 0, 1.95, () => R0 / 2, (u) => 0.35 * Math.sin(Math.PI * Math.pow(u, 0.6)) ** 2); return finish([b], 1, { fade: 0.2 }); }],
  pop: [4, 0.3, (v, r) => { const [b] = bufs(0.12); sweep(b, SR, 0, 0.07, (u) => 230 + 520 * u * u, (u) => Math.exp(-u * 3) * Math.min(1, u * 14) * (1 - u)); noise(b, SR, r, 0, 0.006, 'bp', () => 900, 0.8, (u) => 0.22 * (1 - u)); return finish([b], 1, { fade: 0.01 }); }],
  paper: [4, 0.3, (v, r) => { const [b] = bufs(0.5); grains(b, SR, r, 0, 0.36 + 0.1 * r(), 240, (x) => Math.pow(x, 1.5), 1800, 6500, 1); noise(b, SR, r, 0, 0.26, 'bp', (u) => 2300 + 900 * Math.sin(u * 9 + v), 0.7, (u) => 0.07 * Math.sin(Math.PI * Math.pow(u, 0.6))); return finish([b], 1, { fade: 0.06 }); }],
  page: [4, 0.55, (v, r) => { const [b] = bufs(0.32); noise(b, SR, r, 0, 0.26, 'bp', (u) => 1400 + 2800 * u, 0.8, (u) => 0.7 * Math.exp(-u * 3.4) * Math.min(1, u * 8)); grains(b, SR, r, 0, 0.12, 40, (x) => x * x, 2000, 6000, 0.5); partial(b, SR, 380 + v * 25, 0.18, 0.04, { attack: 1e-3 }); return finish([b], 1, { fade: 0.03 }); }],
  glass: [4, 0.6, (v, r) => { const [L, Rr] = bufs(1.2, 2), f = R0 * 16 * [1, 9 / 8, 5 / 4, 3 / 2][v];
    for (const [c, d] of [[L, 1], [Rr, 1.001]]) for (const [k, a, dc] of glassParts) partial(c, SR, f * k * d, a, dc, { attack: 4e-4, phase: r() });
    for (const c of [L, Rr]) noise(c, SR, r, 0, 0.004, 'hp', () => 5000, 0.7, (u) => 0.5 * (1 - u));
    return finish([L, Rr], 1, { fade: 0.1 }); }],
  crystal: [2, 0.8, function* (v, r) { const [L, Rr] = bufs(2.4, 2);
    for (const c of [L, Rr]) { noise(c, SR, r, 0, 0.05, 'hp', () => 2600, 0.6, (u) => Math.exp(-u * 5)); partial(c, SR, 88, 0.35, 0.25, { attack: 2e-3 }); }
    yield;
    for (let i = 0; i < 36; i++) { const at = 0.01 + Math.pow(r(), 1.8) * 1.6, f = 2400 + r() * 5200, a = 0.55 * Math.exp(-at * 1.6) * (0.4 + 0.6 * r()), p = r();
      for (const [k, aa, d] of glassParts) { partial(L, SR, f * k, a * aa * (1 - p), d * (0.2 + 0.5 * r()), { at, attack: 3e-4, phase: r() }); partial(Rr, SR, f * k * 1.001, a * aa * p, d * (0.2 + 0.5 * r()), { at, attack: 3e-4, phase: r() }); }
      if (i % 3 === 2) yield; }
    yield; return finish([L, Rr], 1, { fade: 0.2 }); }],
  type: [6, 0.45, (v, r) => { const [b] = bufs(0.12); noise(b, SR, r, 0, 0.008, 'bp', () => 1800 + v * 90, 0.9, (u) => 0.9 * (1 - u)); partial(b, SR, 185 + r() * 30, 0.6, 0.03, { attack: 1e-3 }); const t2 = 0.04 + r() * 0.02; noise(b, SR, r, t2, 0.006, 'bp', () => 2600, 1, (u) => 0.3 * (1 - u)); partial(b, SR, 1300, 0.18, 0.02, { at: t2 }); return finish([b], 1); }],
  spark: [4, 0.45, (v, r) => { const [b] = bufs(0.22); grains(b, SR, r, 0, 0.18, 34, (x) => Math.pow(x, 0.8), 3000, 9000, 1); partial(b, SR, 3900 + v * 300, 0.15, 0.05); return finish([b], 1, { fade: 0.02 }); }],
  win: [1, 0.85, function* (v, r) { const [L, Rr] = bufs(4.2, 2);
    for (const c of [L, Rr]) { sweep(c, SR, 0, 0.6, (u) => 40 + 50 * Math.exp(-u * 12), (u) => 0.8 * Math.exp(-u * 5) * Math.min(1, u * 200)); }
    yield;
    const notes = [2, 2.5, 3, 4, 5, 6];
    for (let n = 0; n < notes.length; n++) { const f = R0 * notes[n], at = n * 0.045;
      for (const [k, a, d] of bellParts) { partial(L, SR, f * k, a * 0.55, d * 0.9, { at, attack: 3e-3, phase: r() }); partial(Rr, SR, f * k * 1.0013, a * 0.55, d * 0.9, { at, attack: 3e-3, phase: r() }); yield; }
      yield; }
    for (let i = 0; i < 34; i++) { const f = R0 * PENTA[Math.floor(r() * 5)] * 16, at = 0.15 + Math.pow(r(), 1.3) * 1.8, a = 0.12 * (0.4 + r()), p = r();
      partial(L, SR, f, a * (1 - p), 0.6 + r() * 0.6, { at, attack: 5e-3 }); partial(Rr, SR, f, a * p, 0.6 + r() * 0.6, { at, attack: 5e-3 }); if (i % 10 === 9) yield; }
    return finish([L, Rr], 1, { fade: 0.4 }); }],
  lantern: [6, 0.6, function* (v, r) { const [L, Rr] = bufs(2.2, 2), f = R0 * 4 * [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3, 2][v];
    for (const c of [L, Rr]) { partial(c, SR, 420 * (1 + 0.04 * (v % 3)), 0.5, 0.07, { attack: 6e-4 }); partial(c, SR, 1130, 0.22, 0.04); partial(c, SR, 2050, 0.1, 0.03); noise(c, SR, r, 0, 0.02, 'bp', () => 900, 0.9, (u) => 0.35 * (1 - u)); }
    yield;
    for (const [c, d] of [[L, 1], [Rr, 1.0012]]) { for (const [k, a, dc] of [[1, 0.55, 1.6], [2, 0.12, 0.8], [2.76, 0.1, 0.45], [5.4, 0.03, 0.2]]) partial(c, SR, f * k * d, a, dc, { at: 0.012, attack: 4e-3, phase: r() }); yield; }
    return finish([L, Rr], 1, { fade: 0.3 }); }],
  heartbeat: [2, 0.8, (v, r) => { const [b] = bufs(1.0);
    for (const [at, g] of [[0, 1], [0.27, 0.72]]) { sweep(b, SR, at, 0.24, (u) => 46 + 30 * Math.exp(-u * 10), (u) => g * Math.exp(-u * 8) * Math.min(1, u * 60)); noise(b, SR, r, at, 0.05, 'lp', () => 320, 0.7, (u) => 0.2 * g * (1 - u)); }
    return finish([b], 1, { fade: 0.1 }); }],
  air: [2, 0.4, function* (v, r) { const [L, Rr] = bufs(1.4, 2); for (const c of [L, Rr]) { yield* noiseG(c, SR, r, 0, 1.38, 'bp', (u) => 700 + 1100 * u, 0.6, (u) => sinEnv(u)); yield; } return finish([L, Rr], 1, { fade: 0.1 }); }],
};

// melodic instruments, rendered at a few octaves and pitched by playbackRate
const INS = {
  pluck: { oct: [2, 4, 8], make: (f, seed) => pluck(f, seed) },
  mallet: { oct: [1, 2, 4], make: function* (f, seed) { const r = rng(seed), [b] = bufs(1.6), k = clamp(520 / f, 0.35, 1.5);
    partial(b, SR, f, 0.9, k, { attack: 2e-3 }); yield; partial(b, SR, f * 3.93, 0.2, k * 0.28, { attack: 1e-3 }); partial(b, SR, f * 9.2, 0.05, k * 0.09); partial(b, SR, f * 2, 0.04, k * 0.5, { attack: 3e-3 });
    noise(b, SR, r, 0, 0.014, 'lp', () => 1400, 0.7, (u) => 0.12 * Math.exp(-4 * u)); yield; return { ch: finish([b], 0.3, { fade: 0.2 }), sr: SR }; } },
  glass: { oct: [4, 8], make: function* (f, seed) { const r = rng(seed), [L, Rr] = bufs(3.4, 2);
    for (const [k, a, d] of [[1, 0.9, 2.6], [2.003, 0.13, 1.5], [2.756, 0.1, 0.8], [5.404, 0.03, 0.35]]) { for (const c of [L, Rr]) partial(c, SR, f * k * (1 + (r() - 0.5) * 12e-4), a, d, { attack: 0.012, phase: r() * 0.5 }); yield; }
    return { ch: finish([L, Rr], 0.3, { fade: 0.6 }), sr: SR }; } },
  bell: { oct: [2, 4, 8], make: function* (f, seed) { const r = rng(seed), [L, Rr] = bufs(3.6, 2);
    for (const [k, a, d] of bellParts) { for (const [c, dt] of [[L, 1], [Rr, 1.0012]]) partial(c, SR, f * k * dt, a, d * 0.8, { attack: 3e-3, phase: r() * 0.6 }); yield; }
    return { ch: finish([L, Rr], 0.3, { fade: 0.4 }), sr: SR }; } },
};
export const INSTR = Object.fromEntries(Object.entries(INS).map(([k, v]) => [k, v.oct]));
export const HIT_NAMES = Object.keys(HITS);
export const HIT_VARIANTS = Object.fromEntries(Object.entries(HITS).map(([k, v]) => [k, v[0]]));

function definitions() {
  const d = {};
  d['ir.room'] = { prio: 0, make: () => impulse({ sec: 0.6, seed: 71, pre: 0.004, damp: 2.2, bright: 0.8, early: 14 }) };
  d['ir.hall'] = { prio: 0.1, make: () => impulse({ sec: 4.2, seed: 72, pre: 0.022, damp: 3.1, bright: 0.85 }) };
  const padPrio = { air: 0.5, strings: 0.6, warm: 0.7, wind: 1.6, glass: 2.4, choir: 2.6, pink: 3.5, brown: 3.6 };
  for (const k in PADS) d['pad.' + k] = { prio: padPrio[k] ?? 4, make: PADS[k] };
  const hitPrio = { whoosh: 1, tick: 1.1, click: 1.2, type: 1.3, page: 1.4, paper: 1.5, air: 1.55, shimmer: 1.7, rise: 1.8, chime: 1.9, sub: 2, thud: 2.1, pop: 2.2, glass: 2.3, spark: 2.7, crystal: 2.8, riser: 2.9, bell: 3, win: 3.1, lantern: 3.2, heartbeat: 3.3 };
  for (const name in HITS) {
    const [nv, peak, gen] = HITS[name];
    for (let v = 0; v < nv; v++) d[`hit.${name}.${v}`] = { prio: (hitPrio[name] ?? 4) + v * 0.01, make: function* () {
      let res = gen(v, rng(name.length * 977 + name.charCodeAt(0) * 31 + v * 7919 + 3));
      if (res && typeof res.next === 'function') res = yield* res;
      for (const c of res) for (let i = 0; i < c.length; i++) c[i] *= peak;
      return { ch: res, sr: SR };
    } };
  }
  const insPrio = { mallet: 1.65, pluck: 2.5, glass: 2.55, bell: 3.4 };
  for (const name in INS) for (const o of INS[name].oct) d[`ins.${name}.${o}`] = { prio: insPrio[name] + o * 0.001, make: () => INS[name].make(R0 * o, o * 13 + name.length) };
  return d;
}

export function createBank({ slice = 2.5 } = {}) {
  const defs = definitions(), done = new Map(), order = Object.keys(defs).sort((a, b) => defs[a].prio - defs[b].prio), urgent = [];
  let cur = null, timer = 0, t0 = 0, t1 = 0, longest = 0, slices = 0, err = null, started = false;
  const toBuffer = (res) => {
    if (typeof AudioBuffer === 'undefined') return res;
    const b = new AudioBuffer({ length: res.ch[0].length, numberOfChannels: res.ch.length, sampleRate: res.sr });
    res.ch.forEach((c, i) => b.copyToChannel(c, i)); return b;
  };
  const begin = (k) => {
    try { const g = defs[k].make(); if (g && typeof g.next === 'function') cur = { k, it: g }; else done.set(k, toBuffer(g)); }
    catch (e) { err = err || e; done.set(k, null); }
  };
  const stepCur = () => {
    try { const r = cur.it.next(); if (r.done) { done.set(cur.k, toBuffer(r.value)); cur = null; } }
    catch (e) { err = err || e; done.set(cur.k, null); cur = null; }
  };
  const nextKey = () => {
    while (urgent.length) { const k = urgent.pop(); if (!done.has(k) && defs[k]) return k; }
    while (order.length) { const k = order.shift(); if (!done.has(k)) return k; }
    return null;
  };
  let worst = 0, worstKey = ''; const slow = [];
  const work = (ms) => {
    const s = performance.now();
    do {
      const a = performance.now(); let k = cur && cur.k;
      if (cur) stepCur(); else { k = nextKey(); if (!k) return false; begin(k); }
      const d = performance.now() - a; if (d > worst) { worst = d; worstKey = k; } if (d > 3 && slow.length < 40) slow.push(k + ':' + d.toFixed(1));
    } while (performance.now() - s < ms);
    return true;
  };
  const run = () => {
    const s = performance.now(), more = work(urgent.length ? slice * 1.4 : slice), d = performance.now() - s;
    slices++; if (d > longest) longest = d;
    if (more) timer = setTimeout(run, 0); else { timer = 0; t1 = performance.now(); }
  };
  return {
    start() { if (started) return; started = true; t0 = performance.now(); timer = setTimeout(run, 30); },
    all() { if (!t0) t0 = performance.now(); while (work(1e9)); t1 = performance.now(); },
    get: (k) => done.get(k) || null,
    has: (k) => !!done.get(k),
    need(k) { if (!done.has(k) && defs[k] && !(cur && cur.k === k) && !urgent.includes(k)) urgent.push(k); },
    keys: () => Object.keys(defs),
    stats: () => ({ done: done.size, total: Object.keys(defs).length, ms: t1 ? Math.round(t1 - t0) : null, longestSlice: +longest.toFixed(2), slices, worstStep: +worst.toFixed(2), worstKey, slow, error: err ? String(err.message || err) : null }),
  };
}
