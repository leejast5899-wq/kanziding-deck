// Shared helpers for transitions: easing, cached mip-mapped copies, projective homography.
import * as THREE from 'three';
import { COLOR } from '../engine/glsl.js';

export const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const lin = (x, a, b) => clamp01((x - a) / (b - a));
export const sm = (x) => (x = clamp01(x), x * x * (3 - 2 * x));
export const s5 = (x) => (x = clamp01(x), x * x * x * (x * (x * 6 - 15) + 10));
export const mix = (a, b, t) => a + (b - a) * t;

const cache = new WeakMap();
function shared(gfx, key, make) {
  let m = cache.get(gfx);
  if (!m) cache.set(gfx, (m = new Map()));
  if (!m.has(key)) {
    const prev = gfx.owner; gfx.owner = null; // never parked: shared by every transition
    try { m.set(key, make()); } finally { gfx.owner = prev; }
  }
  return m.get(key);
}

// A full-resolution, mip-mapped, LINEAR-light copy of a frame. Two slots (0: outgoing, 1: incoming).
export function mipSlot(gfx, slot = 0) {
  return shared(gfx, 'mip' + slot, () => {
    const rt = gfx.target({ mips: true });
    rt.texture.anisotropy = 8;
    const p = gfx.pass(COLOR + 'uniform sampler2D tA; void main(){ o=vec4(toLin(clamp(texture(tA,vUv).rgb,0.,1.)),1.); }', { tA: null });
    return {
      rt,
      get texture() { return rt.texture; },
      update(src) {
        if (rt.width !== gfx.W || rt.height !== gfx.H) rt.setSize(gfx.W, gfx.H);
        p.u.tA.value = src.texture; p.render(rt);
        return rt.texture;
      },
    };
  });
}

// Matrix mapping clip-space (x,y,1) -> texture uv (u,v,w) for a quad given as clip corners TL,TR,BR,BL.
// Returns null for degenerate quads.
export function quadToUv(c, out = new THREE.Matrix3()) {
  const [TL, TR, BR, BL] = c;
  const x0 = BL[0], y0 = BL[1], x1 = BR[0], y1 = BR[1], x2 = TR[0], y2 = TR[1], x3 = TL[0], y3 = TL[1];
  const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
  let a, b, cc, d, e, f, g, h;
  if (Math.abs(dx3) < 1e-9 && Math.abs(dy3) < 1e-9) {
    a = x1 - x0; b = x2 - x1; cc = x0; d = y1 - y0; e = y2 - y1; f = y0; g = 0; h = 0;
  } else {
    const den = dx1 * dy2 - dx2 * dy1;
    if (Math.abs(den) < 1e-12) return null;
    g = (dx3 * dy2 - dx2 * dy3) / den; h = (dx1 * dy3 - dx3 * dy1) / den;
    a = x1 - x0 + g * x1; b = x3 - x0 + h * x3; cc = x0; d = y1 - y0 + g * y1; e = y3 - y0 + h * y3; f = y0;
  }
  out.set(a, b, cc, d, e, f, g, h, 1);
  if (Math.abs(out.determinant()) < 1e-14) return null;
  out.invert();
  // keep w positive inside the quad
  const el = out.elements, cx = (x0 + x1 + x2 + x3) / 4, cy = (y0 + y1 + y2 + y3) / 4;
  if (el[2] * cx + el[5] * cy + el[8] < 0) out.multiplyScalar(-1);
  return out;
}
