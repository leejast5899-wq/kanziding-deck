// Offline synthesis primitives. Everything writes into Float32Array buffers; nothing here touches Web Audio.
export const TAU = Math.PI * 2;
export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
export const expd = (u, k) => Math.exp(-k * u);

// mulberry32: small seeded generator so every sound is identical on every load
export function rng(seed) {
  let a = (seed * 1013904223 + 12345) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const seedOf = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };

export const bufs = (sec, ch = 1, sr = 48000) => Array.from({ length: ch }, () => new Float32Array(Math.max(1, Math.ceil(sec * sr))));

// Trapezoidal state-variable filter (lp / bp / hp taps)
export class SVF {
  constructor(sr = 48000, f = 1000, q = 0.707) { this.sr = sr; this.s1 = 0; this.s2 = 0; this.lp = this.bp = this.hp = 0; this.set(f, q); }
  set(f, q = 0.707) {
    const g = Math.tan(Math.PI * clamp(f, 10, this.sr * 0.45) / this.sr);
    this.k = 1 / q; this.a1 = 1 / (1 + g * (g + this.k)); this.a2 = g * this.a1; this.a3 = g * this.a2;
  }
  run(x) {
    const v3 = x - this.s2, v1 = this.a1 * this.s1 + this.a2 * v3, v2 = this.s2 + this.a2 * this.s1 + this.a3 * v3;
    this.s1 = 2 * v1 - this.s1; this.s2 = 2 * v2 - this.s2;
    this.lp = v2; this.bp = v1; this.hp = x - this.k * v1 - v2;
    return v2;
  }
}

// Exponentially decaying sinusoid (modal partial). decay = seconds to -60 dB.
export function partial(buf, sr, f, amp, decay, { at = 0, attack = 0.001, phase = 0 } = {}) {
  if (f <= 8 || f >= sr * 0.45 || amp === 0) return;
  let i = Math.floor(at * sr); const n = buf.length;
  const r = Math.exp(-6.9078 / (decay * sr)), w = TAU * f / sr;
  const c = Math.cos(w) * r, s = Math.sin(w) * r;
  let y = amp * Math.sin(phase), x = amp * Math.cos(phase);
  const atk = Math.max(1, attack * sr), end = Math.min(n, i + Math.ceil(decay * sr * 1.4));
  for (let k = 0; i < end; i++, k++) {
    buf[i] += k < atk ? y * (0.5 - 0.5 * Math.cos(Math.PI * k / atk)) : y;
    const ny = y * c + x * s; x = x * c - y * s; y = ny;
  }
}

const BLK = 16;
// Sine with a frequency and amplitude trajectory over normalized time u in [0,1].
// A rotating phasor replaces per-sample trig; envelopes are evaluated per 16-sample block and interpolated.
export function sweep(buf, sr, at, dur, freq, amp, phase = 0) {
  const i0 = Math.floor(at * sr), len = Math.min(Math.floor(dur * sr), buf.length - i0);
  let c = Math.cos(phase), s = Math.sin(phase), cw = 1, sw = 0, a0 = amp(0), a1 = a0;
  for (let k = 0; k < len; k++) {
    const j = k % BLK;
    if (j === 0) { const u = k / len, w = TAU * freq(u) / sr; cw = Math.cos(w); sw = Math.sin(w); const m = 1 / Math.hypot(c, s); c *= m; s *= m; a0 = k === 0 ? amp(0) : a1; a1 = amp(Math.min(1, (k + BLK) / len)); }
    buf[i0 + k] += s * (a0 + (a1 - a0) * (j / BLK));
    const nc = c * cw - s * sw; s = s * cw + c * sw; c = nc;
  }
}

// Filtered white noise; mode is 'lp' | 'bp' | 'hp'; cutoff and gain follow functions of u
export function noise(buf, sr, rnd, at, dur, mode, freq, q, amp) {
  const f = new SVF(sr, freq(0), q), i0 = Math.floor(at * sr), len = Math.min(Math.floor(dur * sr), buf.length - i0);
  let a0 = amp(0), a1 = a0;
  for (let k = 0; k < len; k++) {
    const j = k % BLK;
    if (j === 0) { const u = k / len; if ((k & 31) === 0) f.set(freq(u), q); a0 = a1; a1 = amp(Math.min(1, (k + BLK) / len)); }
    f.run(rnd() * 2 - 1);
    buf[i0 + k] += f[mode] * (a0 + (a1 - a0) * (j / BLK));
  }
}

// Generator twin of noise(): same output, yields every 8192 samples so long bursts never block a frame
export function* noiseG(buf, sr, rnd, at, dur, mode, freq, q, amp) {
  const f = new SVF(sr, freq(0), q), i0 = Math.floor(at * sr), len = Math.min(Math.floor(dur * sr), buf.length - i0);
  let a0 = amp(0), a1 = a0;
  for (let k = 0; k < len; k++) {
    const j = k % BLK;
    if (j === 0) { const u = k / len; if ((k & 31) === 0) f.set(freq(u), q); a0 = a1; a1 = amp(Math.min(1, (k + BLK) / len)); if ((k & 8191) === 0 && k) yield; }
    f.run(rnd() * 2 - 1);
    buf[i0 + k] += f[mode] * (a0 + (a1 - a0) * (j / BLK));
  }
}

// Sparse impulses (crackle / paper grain) through a band
export function grains(buf, sr, rnd, at, dur, count, shape, lo = 1500, hi = 6000, gain = 1) {
  const raw = new Float32Array(Math.ceil(dur * sr) + 400);
  for (let g = 0; g < count; g++) {
    const p = Math.floor(shape(rnd()) * dur * sr), a = Math.pow(rnd(), 2.6) * (rnd() < 0.5 ? -1 : 1), l = 4 + Math.floor(rnd() * rnd() * 120);
    for (let k = 0; k < l && p + k < raw.length; k++) raw[p + k] += a * (rnd() * 2 - 1) * (1 - k / l);
  }
  const b1 = new SVF(sr, lo * 1.2, 1.1), b2 = new SVF(sr, Math.sqrt(lo * hi), 1.3), b3 = new SVF(sr, hi, 0.9), l = new SVF(sr, Math.min(9500, hi * 1.5), 0.6);
  const i0 = Math.floor(at * sr);
  for (let k = 0; k < raw.length && i0 + k < buf.length; k++) {
    const x = raw[k]; b1.run(x); b2.run(x); b3.run(x);
    buf[i0 + k] += gain * l.run(b1.bp * 0.8 + b2.bp * 0.9 + b3.bp * 0.5);
  }
}

// DC block, tail fade, normalize every channel to a common peak
export function finish(chs, peak = 1, { fade = 0.005, sr = 48000, dc = true } = {}) {
  let m = 0;
  for (const c of chs) {
    if (dc) { let px = 0, py = 0; const R = 1 - TAU * 16 / sr; for (let i = 0; i < c.length; i++) { const x = c[i]; py = x - px + R * py; px = x; c[i] = py; } }
    const fl = Math.min(c.length, Math.floor(fade * sr));
    for (let i = 0; i < fl; i++) c[c.length - 1 - i] *= i / fl;
    for (let i = 0; i < c.length; i++) { const a = Math.abs(c[i]); if (a > m) m = a; }
  }
  const k = m > 0 && isFinite(m) ? peak / m : 0;
  for (const c of chs) for (let i = 0; i < c.length; i++) c[i] *= k;
  return chs;
}

// ---- small radix-2 complex FFT, as a generator so it can be sliced across frames
const twiddles = new Map();
function tw(n) {
  if (!twiddles.has(n)) { const c = new Float32Array(n / 2), s = new Float32Array(n / 2); for (let i = 0; i < n / 2; i++) { c[i] = Math.cos(TAU * i / n); s[i] = Math.sin(TAU * i / n); } twiddles.set(n, { c, s }); }
  return twiddles.get(n);
}
// in-place; sign = +1 gives the inverse direction (unscaled)
export function* fft(re, im, sign = -1) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit;
    if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
    if ((i & 32767) === 0) yield;
  }
  const { c, s } = tw(n); let work = 0;
  for (let size = 2; size <= n; size <<= 1) {
    const half = size >> 1, step = n / size;
    for (let st = 0; st < n; st += size) {
      for (let k = 0, t = 0; k < half; k++, t += step) {
        const a = st + k, b = a + half, wr = c[t], wi = sign * s[t];
        const xr = re[b] * wr - im[b] * wi, xi = re[b] * wi + im[b] * wr;
        re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
      }
      work += half; if (work > 24000) { work = 0; yield; }
    }
  }
}

// PADsynth-style looped tone: gaussian-widened harmonics, random phases, one inverse FFT gives a seamless stereo loop.
// parts: [[ratio, amp, bandwidthCents]]; noiseFn(freqHz) adds a broadband floor
export function* padsynth({ f0, parts = [], N = 1 << 17, sr = 32000, seed = 1, mono = 160, noiseFn = null, rms = 0.12, bw = 25 }) {
  const half = N >> 1, bin = sr / N, A = new Float32Array(half);
  let cnt = 0;
  for (const [ratio, amp, cents] of parts) {
    const f = f0 * ratio; if (f >= sr * 0.46) continue;
    const bwHz = Math.max(bin * 0.9, (Math.pow(2, (cents ?? bw) / 1200) - 1) * f);
    const lo = Math.max(1, Math.floor((f - 3 * bwHz) / bin)), hi = Math.min(half - 1, Math.ceil((f + 3 * bwHz) / bin));
    const g = amp / Math.sqrt(bwHz);
    for (let k = lo; k <= hi; k++) { const x = (k * bin - f) / bwHz; A[k] += g * Math.exp(-x * x); }
    if (++cnt % 16 === 0) yield;
  }
  if (noiseFn) for (let k = 1; k < half; k++) { A[k] += noiseFn(k * bin); if ((k & 16383) === 0) yield; }
  yield;
  const re = new Float32Array(N), im = new Float32Array(N), rnd = rng(seed), monoBin = mono / bin;
  for (let k = 1; k < half; k++) {
    const a = A[k]; if (a < 1e-9) continue;
    const al = rnd() * TAU, be = k < monoBin ? al - Math.PI / 2 : rnd() * TAU;
    const ca = Math.cos(al), sa = Math.sin(al), cb = Math.cos(be), sb = Math.sin(be);
    re[k] = a * (ca - sb); im[k] = a * (sa + cb);
    re[N - k] = a * (ca + sb); im[N - k] = a * (cb - sa);
    if ((k & 8191) === 0) yield;
  }
  yield* fft(re, im, 1);
  for (const ch of [re, im]) {
    let e = 0; for (let i = 0; i < N; i++) e += ch[i] * ch[i];
    yield;
    const k = rms / Math.sqrt(e / N || 1); for (let i = 0; i < N; i++) ch[i] *= k;
    yield;
  }
  return { ch: [re, im], sr };
}

// Plucked string as a bank of exactly tuned decaying harmonics (pluck position shapes the spectrum)
export function* pluck(f, seed, sr = 48000) {
  const len = f > 350 ? 1.9 : 2.6, out = new Float32Array(Math.ceil(len * sr)), rnd = rng(seed), pos = 0.17 + rnd() * 0.05;
  for (let h = 1; h <= 18; h++) {
    const fh = f * h * (1 + 0.0004 * h * h); if (fh > 9000) break;
    const a = Math.abs(Math.sin(Math.PI * h * pos)) / Math.pow(h, 1.05), d = (f > 350 ? 1.5 : 2.2) / Math.pow(h, 0.75);
    partial(out, sr, fh, a, d, { attack: 0.0015, phase: rnd() * 0.4 });
    if (h % 4 === 0) yield;
  }
  noise(out, sr, rnd, 0, 0.012, 'bp', () => f * 6, 0.9, (u) => 0.25 * (1 - u));
  const top = new SVF(sr, 5200, 0.6);
  for (let i = 0; i < out.length; i++) out[i] = top.run(out[i]);
  finish([out], 0.3, { fade: 0.4, sr });
  return { ch: [out], sr };
}

// Reverb impulse: decaying noise whose brightness falls with time, plus optional early reflections
export function* impulse({ sec, seed, pre = 0.01, bright = 0.85, damp = 3, early = 0, sr = 48000 }) {
  const n = Math.floor(sec * sr), chs = [new Float32Array(n), new Float32Array(n)];
  for (let c = 0; c < 2; c++) {
    const rnd = rng(seed + c * 101), out = chs[c], f = new SVF(sr, 9000, 0.6), p = Math.floor(pre * sr);
    for (let i = p; i < n; i++) {
      const u = (i - p) / (n - p);
      if ((i & 63) === 0) f.set(lerp(9500 * bright, 900, Math.pow(u, 0.55)), 0.6);
      out[i] = f.run(rnd() * 2 - 1) * Math.exp(-damp * 2.3 * u) * Math.min(1, (i - p) / (0.006 * sr));
      if ((i & 8191) === 0) yield;
    }
    for (let e = 0; e < early; e++) { const at = Math.floor((0.004 + 0.045 * Math.pow(rnd(), 1.3)) * sr); if (at < n) out[at] += (rnd() < 0.5 ? -1 : 1) * 0.45 * Math.exp(-e * 0.15); }
  }
  yield;
  finish([chs[0]], 1, { fade: 0.05, sr }); yield;
  finish([chs[1]], 1, { fade: 0.05, sr }); yield;
  for (const c of chs) { for (let i = 0; i < c.length; i++) c[i] *= 0.5; yield; }
  return { ch: chs, sr };
}
