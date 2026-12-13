// Scene scaffolding: HDR world target → graded output → crisp overlay; typography presets.
import * as THREE from 'three';
import { makeSky } from './world/world.js';
import { E, clamp, lerp } from './engine/util.js';

export function stage(ctx, { sky = 'dawn', fov = 40, near = 1, far = 30000, look = {}, clear = 0x000000, msaa = 4 } = {}) {
  const { gfx } = ctx;
  const qm = new URLSearchParams(location.search).get('msaa');   // ?msaa=N overrides (perf experiments)
  const isMobile = (typeof matchMedia !== 'undefined' && matchMedia('(pointer:coarse)').matches) || /iPhone|iPad|iPod|Android/i.test(navigator.userAgent || '');
  const hdr = gfx.target({ samples: qm !== null ? +qm : (isMobile ? 0 : msaa), depth: true, dyn: true });
  const scene = new THREE.Scene(); const cam = new THREE.PerspectiveCamera(fov, 16 / 9, near, far);
  const S = sky ? makeSky(sky) : null; if (S) scene.add(S.mesh);
  const ov = ctx.overlay();
  const st = {
    hdr, scene, cam, sky: S, ov, look: { tone: 'agx', exposure: 1, bloom: 0.5, threshold: 1.1, knee: 0.6, radius: 0.85, contrast: 1.06, saturation: 1.06, vignette: 0.22, grain: 0.03, ca: 0.002, halation: 0.3, ...look },
    pre: null, post: null, shift: 0,
    render(rt, s, extra) {
      cam.aspect = gfx.aspect; if (st.shift) cam.setViewOffset(1000 * gfx.aspect, 1000, -st.shift * 1000 * gfx.aspect, 0, 1000 * gfx.aspect, 1000); else if (cam.view) cam.clearViewOffset(); cam.updateProjectionMatrix();
      if (S) S.U.uT.value = s.t;
      gfx.draw(scene, cam, hdr, { clear: true, color: clear });
      if (st.pre) st.pre(hdr, s);
      gfx.post(hdr, rt, { ...st.look, ...(extra || {}), time: s.t });
      if (st.post) st.post(rt, s);
      ov.render(rt);
    },
  };
  return st;
}

// typography presets (logical px)
export const TY = {
  kicker: { size: 24, weight: 600, tracking: 0.16, color: '#ffffff' },
  title: { size: 96, weight: 800, tracking: -0.025, leading: 1.12, color: '#ffffff' },
  h2: { size: 64, weight: 700, tracking: -0.02, leading: 1.18, color: '#ffffff' },
  h3: { size: 44, weight: 700, tracking: -0.015, leading: 1.25, color: '#ffffff' },
  body: { size: 32, weight: 500, tracking: -0.005, leading: 1.5, color: '#ffffff' },
  small: { size: 24, weight: 500, tracking: 0, leading: 1.5, color: '#ffffff' },
  num: { size: 120, weight: 800, tracking: -0.04, color: '#ffffff' },
};
export const T = (ctx, str, preset, o = {}) => ctx.text(str, { ...TY[preset], ...o });

// beat-driven reveal helper: show text during [beat b, from a..z seconds], exit when beat > b (unless keep)
export function reveal(txt, s, b, { a = 0, z = 1.2, style = 'rise', by = 'glyph', stagger = 0.4, keep = false, exitB = null, blur = 0 } = {}) {
  const p = s.k(b, a, z, E.lin);
  let q = 0;
  const eb = exitB ?? b + 1;
  if (!keep && eb < s.n) q = s.k(eb, 0, 0.7, E.lin);
  if (s.exit > 0) q = Math.max(q, clamp(s.exit * 1.6));
  txt.show(p, { style, q, stagger, by, blur });
  return p;
}
export const beatMix = (s) => { let v = 0; for (let i = 0; i < s.n; i++) v += s.p[i]; return v; };
export { E, clamp, lerp };

// darkening scrim drawn after grading, under the overlay text. mode: 'bl' bottom-left, 'b' bottom, 'l' left, 'c' centre, 'full'
export function scrim(ctx, { mode = 'bl', color = [0.02, 0.03, 0.09], strength = 0.55 } = {}) {
  const p = ctx.gfx.pass(`uniform vec3 uC; uniform float uA,uM; void main(){ vec2 q=vUv; float a;
    if(uM<.5) a=smoothstep(1.15,.0,length((q-vec2(0.,0.))*vec2(1.25,1.9)));
    else if(uM<1.5) a=smoothstep(.62,.0,q.y);
    else if(uM<2.5) a=smoothstep(.72,.0,q.x);
    else if(uM<3.5) a=smoothstep(.9,.0,length((q-.5)*vec2(1.6,2.2)));
    else a=1.;
    o=vec4(uC,a*uA); }`, { uC: new THREE.Vector3(...color), uA: strength, uM: { bl: 0, b: 1, l: 2, c: 3, full: 4 }[mode] }, { blending: THREE.NormalBlending, transparent: true });
  return { set(a) { p.u.uA.value = a; return this; }, draw(rt) { if (p.u.uA.value > 0.002) p.render(rt); } };
}
