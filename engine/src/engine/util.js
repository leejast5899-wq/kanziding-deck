export const TAU = Math.PI * 2;
export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const lerp = (a, b, t) => a + (b - a) * t;
export const inv = (a, b, x) => clamp((x - a) / (b - a));
export const smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
export const smoother = (x) => { x = clamp(x); return x * x * x * (x * (x * 6 - 15) + 10); };
export const damp = (k, dt) => 1 - Math.exp(-k * dt);
export const E = {
  lin: (t) => clamp(t),
  in2: (t) => (t = clamp(t), t * t), out2: (t) => (t = clamp(t), 1 - (1 - t) * (1 - t)), io2: (t) => (t = clamp(t), t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2),
  in3: (t) => (t = clamp(t), t * t * t), out3: (t) => (t = clamp(t), 1 - (1 - t) ** 3), io3: (t) => (t = clamp(t), t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
  out4: (t) => (t = clamp(t), 1 - (1 - t) ** 4), io4: (t) => (t = clamp(t), t < 0.5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2),
  out5: (t) => (t = clamp(t), 1 - (1 - t) ** 5), io5: (t) => (t = clamp(t), t < 0.5 ? 16 * t ** 5 : 1 - (-2 * t + 2) ** 5 / 2),
  outBack: (t, s = 1.70158) => (t = clamp(t), 1 + (s + 1) * (t - 1) ** 3 + s * (t - 1) ** 2),
  outExpo: (t) => (t = clamp(t), t >= 1 ? 1 : 1 - 2 ** (-10 * t)),
  ioSine: (t) => (t = clamp(t), -(Math.cos(Math.PI * t) - 1) / 2),
  spring: (t, f = 7, d = 5) => (t = Math.max(0, t), 1 - Math.exp(-d * t) * Math.cos(f * t)),
};
export function rng(seed = 1) {
  let t = seed >>> 0;
  return () => { t |= 0; t = (t + 0x6d2b79f5) | 0; let r = Math.imul(t ^ (t >>> 15), 1 | t); r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r; return ((r ^ (r >>> 14)) >>> 0) / 4294967296; };
}
export const hash1 = (i) => { const t = Math.sin(i * 127.1 + 311.7) * 43758.5453; return t - Math.floor(t); };
export const noise1 = (x) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return lerp(hash1(i), hash1(i + 1), u) * 2 - 1; };
export const hex = (h) => { const n = parseInt(h.replace('#', ''), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
export const lin = (h) => hex(h).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
export const mixArr = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
// interpolate look objects
export function mixLook(a, b, t) {
  const o = {};
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const x = a[k], y = b[k];
    if (Array.isArray(x) || Array.isArray(y)) o[k] = mixArr(x || [0, 0, 0], y || [0, 0, 0], t);
    else if (typeof x === 'number' || typeof y === 'number') o[k] = lerp(x ?? 0, y ?? 0, t);
    else o[k] = t < 0.5 ? (x ?? y) : (y ?? x);
  }
  return o;
}
