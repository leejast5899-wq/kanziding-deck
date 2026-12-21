// Renderer, render targets, fullscreen passes, HDR post (bloom + grade) and final present.
import * as THREE from 'three';
import { HASH, COLOR } from './glsl.js';

const VERT = `precision highp float; in vec3 position; out vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }`;
const FRAG_HEAD = `precision highp float; precision highp int; precision highp sampler2D; precision highp sampler3D;
in vec2 vUv; out vec4 o; uniform vec2 uRes; uniform float uTime;
`;

export function createGfx(canvas, { headless = false } = {}) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: headless });
  r.autoClear = false;
  r.toneMapping = THREE.NoToneMapping;
  r.outputColorSpace = THREE.LinearSRGBColorSpace;
  r.debug.checkShaderErrors = true;
  const gl = r.getContext();
  gl.getExtension('EXT_color_buffer_float'); gl.getExtension('EXT_color_buffer_half_float'); gl.getExtension('OES_texture_float_linear');

  // Detect GPU capability tier so classroom Windows PCs (Intel UHD / Iris / AMD iGPU / Software WebGL)
  // automatically get 60fps-friendly settings while keeping 1080p HD text + RCAS-sharpened 3D visuals.
  const isMobile = (typeof matchMedia !== 'undefined' && matchMedia('(pointer:coarse)').matches) || /iPhone|iPad|iPod|Android/i.test(navigator.userAgent || '');
  let rendererName = '';
  try {
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    rendererName = String((dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)) || '');
  } catch { /* ignore */ }
  const qTier = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams();
  let tier = 'high';
  if (qTier.has('hq')) tier = 'high';
  else if (qTier.has('sw')) tier = 'sw';
  else if (qTier.has('igpu') || qTier.has('pc')) tier = 'igpu';
  else if (isMobile) tier = 'mobile';
  else if (/swiftshader|llvmpipe|software|basic render|warp|lavapipe|mesa offscreen/i.test(rendererName)) tier = 'sw';
  else if (
    (/intel/i.test(rendererName) && !/\barc\b/i.test(rendererName)) ||
    (/amd.*radeon(\(tm\))?\s*(graphics|vega|r[2-7]\b|780m|760m|680m|660m)/i.test(rendererName) && !/\brx\s*[4-9]/i.test(rendererName)) ||
    /nvidia.*(gt\s*[0-9]{3,4}|mx[0-9]{3}|quadro\s*[kpt][0-9]{3}\b)/i.test(rendererName)
  ) tier = 'igpu';
  const isLowPower = tier !== 'high';
  if (typeof window !== 'undefined') { window.__GPU_TIER = tier; window.__GPU_RENDERER = rendererName; }

  const tri = new THREE.BufferGeometry();
  tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  tri.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
  const cam = new THREE.Camera();
  const targets = new Set();
  // dyn (3D scene) targets are allocated once at full size; a lower q3 only shrinks the viewport they are drawn into, so
  // quality changes and per-transition scaling never reallocate GPU memory (no hitch). _vs = the used fraction (for sampling).
  const vp = (t) => { const w = Math.max(1, Math.round(t.width * g.q3)), h = Math.max(1, Math.round(t.height * g.q3)); t.viewport.set(0, 0, w, h); t.scissor.set(0, 0, w, h); t.scissorTest = g.q3 < 1; t._vs = [w / t.width, h / t.height]; };
  const fit = (t) => { t.setSize(Math.max(1, Math.round(g.W * t._scale)), Math.max(1, Math.round(g.H * t._scale))); if (t._dyn) vp(t); };

  const g = {
    THREE, r, gl, W: 2, H: 2, aspect: 1, q: 1, q3: 1, owner: null, errors: [],
    tier, isMobile, isLowPower, isSoft: tier === 'sw', rendererName,
    // dyn targets (the 3D scene buffers) are additionally scaled by q3, so a weak GPU can render the scene smaller while
    // text, slides and UI drawn after post stay at full resolution
    target({ scale = 1, w = 0, h = 0, samples = 0, depth = false, dyn = false, type = THREE.HalfFloatType, filter = THREE.LinearFilter, wrap = THREE.ClampToEdgeWrapping, mips = false, format = THREE.RGBAFormat } = {}) {
      const es = scale;
      const rt = new THREE.WebGLRenderTarget(w || Math.max(1, Math.round(g.W * es)), h || Math.max(1, Math.round(g.H * es)), {
        samples, depthBuffer: depth, type, format, minFilter: mips ? THREE.LinearMipmapLinearFilter : filter, magFilter: filter, wrapS: wrap, wrapT: wrap, generateMipmaps: mips,
      });
      rt._scale = scale; rt._dyn = dyn; rt._fixed = !!w; if (dyn) vp(rt); rt._owner = g.owner; rt._parked = false;
      targets.add(rt);
      return rt;
    },
    free(rt) { targets.delete(rt); rt.dispose(); },
    park(owner, on) {
      for (const t of targets) if (t._owner === owner && !t._fixed && t._parked !== on) {
        t._parked = on;
        if (on) t.setSize(2, 2); else fit(t);
      }
    },
    resize(w, h, cw = w, ch = h) {
      g.W = w; g.H = h; g.aspect = w / h;
      r.setSize(cw, ch, false);
      for (const t of targets) if (!t._fixed && !t._parked) fit(t);
    },
    setQ3(v) { if (v === g.q3) return; g.q3 = v; for (const t of targets) if (t._dyn && !t._fixed) vp(t); },
    // fullscreen fragment pass. frag gets FRAG_HEAD (vUv, o, uRes, uTime) prepended.
    pass(frag, uniforms = {}, { blending = THREE.NoBlending, transparent = false, defines = {} } = {}) {
      const u = { uRes: { value: new THREE.Vector2() }, uTime: { value: 0 } };
      for (const k in uniforms) { const v = uniforms[k]; u[k] = v && typeof v === 'object' && 'value' in v ? v : { value: v }; }
      const def = Object.entries(defines).map(([k, v]) => `#define ${k} ${v}\n`).join('');
      const material = new THREE.RawShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG_HEAD + def + frag, uniforms: u, glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, blending, transparent });
      const mesh = new THREE.Mesh(tri, material); mesh.frustumCulled = false;
      const sc = new THREE.Scene(); sc.add(mesh); sc.matrixWorldAutoUpdate = false;
      return {
        u, material,
        render(rt, clear = false) { u.uRes.value.set(rt ? rt.width : g.W, rt ? rt.height : g.H); r.setRenderTarget(rt || null); if (clear) r.clear(); r.render(sc, cam); },
        dispose() { material.dispose(); },
      };
    },
    draw(scene, camera, rt, { clear = true, color = null, alpha = 1 } = {}) {
      r.setRenderTarget(rt || null);
      if (clear) { if (color !== null) r.setClearColor(color, alpha); else r.setClearColor(0x000000, 1); r.clear(true, true, false); }
      r.render(scene, camera);
    },
    copy(src, dst) { copyP.u.tA.value = src.texture || src; copyP.render(dst); },
    time(fn, n = 12) {
      const px = new Uint8Array(4); const sync = () => { r.setRenderTarget(null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); };
      fn(); sync(); const t0 = performance.now(); for (let i = 0; i < n; i++) fn(); sync(); return (performance.now() - t0) / n;
    },
  };
  const copyP = g.pass('uniform sampler2D tA; void main(){ o=texture(tA,vUv); }', { tA: null });

  // ---- bloom: crisp energy-conserving down/up chain (4-level discrete GPU / 3-level iGPU & mobile for smooth FPS & zero haze)
  const LV = isLowPower ? 3 : 4, down = [], up = [];
  for (let i = 0; i < LV; i++) { const s = 1 / (2 << i); down.push(g.target({ scale: s })); up.push(g.target({ scale: s })); }
  const dP = g.pass(`uniform sampler2D tA; uniform vec2 uPx,uSS; uniform float uThr,uKnee,uFirst;
    vec3 s(vec2 d){ vec3 c=texture(tA,min((vUv+d*uPx/uSS)*uSS,uSS-uPx*.5)).rgb; c=clamp(c,0.,400.); if(uFirst>.5){ float l=max(c.r,max(c.g,c.b)); float rq=clamp(l-uThr+uKnee,0.,2.*uKnee); rq=rq*rq/(4.*uKnee+1e-4); float k=max(rq,l-uThr)/max(l,1e-4); c*=k; c/=1.+dot(c,vec3(.2126,.7152,.0722))*.1; } return c; }
    void main(){ vec3 c=s(vec2(0))*.125; c+=(s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1)))*.125; c+=(s(vec2(-2,0))+s(vec2(2,0))+s(vec2(0,-2))+s(vec2(0,2)))*.0625; c+=(s(vec2(-2,-2))+s(vec2(2,-2))+s(vec2(-2,2))+s(vec2(2,2)))*.03125; o=vec4(c,1.); }`,
    { tA: null, uPx: new THREE.Vector2(), uSS: new THREE.Vector2(1, 1), uThr: 1, uKnee: 0.5, uFirst: 0 });
  const uP = g.pass(`uniform sampler2D tA,tB; uniform vec2 uPx; uniform float uR;
    void main(){ vec3 c=vec3(0); for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ float w=(x==0?2.:1.)*(y==0?2.:1.); c+=w*texture(tA,vUv+vec2(x,y)*uPx).rgb; } o=vec4(texture(tB,vUv).rgb+c/16.*uR,1.); }`,
    { tA: null, tB: null, uPx: new THREE.Vector2(), uR: 1 });
  const grade = g.pass(COLOR + HASH + `
    uniform sampler2D tA,tB; uniform vec2 uSS,uPx; uniform float uExp,uBloom,uTone,uCon,uSat,uVig,uGrain,uCA,uHal,uFade,uWarm,uSharp; uniform vec3 uLift,uGain,uFadeC;
    vec3 agx(vec3 v){ const mat3 M=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104);
      v=M*v; v=clamp(log2(max(v,1e-10)),-12.47393,4.026069); v=(v+12.47393)/(4.026069+12.47393);
      vec3 x2=v*v,x4=x2*x2; v=15.5*x4*x2-40.14*x4*v+31.96*x4-6.868*x2*v+.4298*x2+.1191*v-.00232;
      const mat3 I=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116);
      return pow(max(I*v,0.),vec3(2.2)); }
    vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
    void main(){ vec2 d=vUv-.5; vec2 uvC=vUv*uSS; vec3 c;
      if(uCA>0.){ vec2 k=d*dot(d,d)*uCA; c=vec3(texture(tA,(vUv-k)*uSS).r,texture(tA,uvC).g,texture(tA,(vUv+k)*uSS).b); } else c=texture(tA,uvC).rgb;
      if(uSharp>.001){
        vec2 uvMax=uSS-uPx*.5;
        vec3 n=clamp(texture(tA,min(uvC+vec2(0.,-uPx.y),uvMax)).rgb,0.,12.);
        vec3 s=clamp(texture(tA,min(uvC+vec2(0., uPx.y),uvMax)).rgb,0.,12.);
        vec3 w=clamp(texture(tA,min(uvC+vec2(-uPx.x,0.),uvMax)).rgb,0.,12.);
        vec3 e=clamp(texture(tA,min(uvC+vec2( uPx.x,0.),uvMax)).rgb,0.,12.);
        vec3 cc=clamp(c,0.,12.);
        vec3 mn=min(min(min(n,s),min(w,e)),cc);
        vec3 mx=max(max(max(n,s),max(w,e)),cc);
        vec3 amp=sqrt(clamp(min(mn,2.-mx)/max(mx,vec3(1e-4)),0.,1.));
        vec3 wt=amp*(-.155*uSharp);
        c=max((cc+(n+s+w+e)*wt)/(1.+4.*wt),0.);
      }
      c=max(c,0.); vec3 b=texture(tB,vUv).rgb; c+=b*uBloom*vec3(1.+uHal*.35,1.,1.-uHal*.35); c*=uExp;
      c*=mix(vec3(1.),vec3(1.06,1.,.92),uWarm);
      if(uTone>1.5) c=aces(c); else if(uTone>.5) c=agx(c); else c=clamp(c,0.,1.);
      c=toSrgb(c); c=(c-.5)*uCon+.5; c=mix(vec3(luma(c)),c,uSat); c=c*uGain+uLift*(1.-c);
      c*=1.-uVig*smoothstep(.25,1.05,length(d*vec2(uRes.x/uRes.y,1.)*1.1)); c=mix(c,uFadeC,uFade);
      if(uGrain>0.){ float n=hash13(vec3(gl_FragCoord.xy,fract(uTime*7.3)*97.)); c+=(n-.5)*uGrain*(1.-abs(luma(c)-.5)); }
      o=vec4(clamp(c,0.,1.),1.); }`,
    { tA: null, tB: null, uSS: new THREE.Vector2(1, 1), uPx: new THREE.Vector2(1 / 1280, 1 / 720), uExp: 1, uBloom: 0, uTone: 1, uCon: 1, uSat: 1, uVig: 0, uGrain: 0, uCA: 0, uHal: 0, uFade: 0, uWarm: 0, uSharp: 0, uLift: new THREE.Vector3(), uGain: new THREE.Vector3(1, 1, 1), uFadeC: new THREE.Vector3() });
  const black = up[LV - 1];

  // look: { exposure, bloom, threshold, knee, radius, tone:'agx'|'aces'|'none', contrast, saturation, vignette, grain, ca, halation, lift, gain, fade, fadeColor, warm, time }
  g.post = (src, dst, L = {}) => {
    const { exposure = 1, bloom = 0, threshold = 1, knee = 0.5, radius = 0.85, tone = 'agx', contrast = 1, saturation = 1, vignette = 0, grain = 0, ca = 0, halation = 0, lift = [0, 0, 0], gain = [1, 1, 1], fade = 0, fadeColor = [0, 0, 0], warm = 0, time = 0 } = L;
    // g.lite: a heavy transition on a weak GPU skips the bloom chain for its 1–2 s (two scenes' post at full res)
    if (bloom > 0 && !g.lite) {
      let s = src;
      for (let i = 0; i < LV; i++) { dP.u.tA.value = s.texture; dP.u.uPx.value.set(1 / s.width, 1 / s.height); dP.u.uFirst.value = i ? 0 : 1; if (i === 0 && src._vs) dP.u.uSS.value.set(...src._vs); else dP.u.uSS.value.set(1, 1); dP.u.uThr.value = threshold; dP.u.uKnee.value = knee; dP.render(down[i]); s = down[i]; }
      let u = down[LV - 1];
      for (let i = LV - 2; i >= 0; i--) { uP.u.tA.value = u.texture; uP.u.tB.value = down[i].texture; uP.u.uPx.value.set(1 / u.width, 1 / u.height); uP.u.uR.value = radius; uP.render(up[i]); u = up[i]; }
    }
    const G = grade.u;
    G.tA.value = src.texture; if (src._vs) G.uSS.value.set(...src._vs); else G.uSS.value.set(1, 1); G.uPx.value.set(1 / src.width, 1 / src.height);
    G.tB.value = bloom > 0 && !g.lite ? up[0].texture : black.texture; G.uExp.value = exposure; G.uBloom.value = bloom / LV * 1.6;
    // AMD FidelityFX-style RCAS sharpening in existing grade pass (zero extra FBO): restores razor-sharp HD detail on 3D pass
    G.uSharp.value = isMobile ? 0.85 : (isLowPower || g.q3 < 0.95 ? 0.72 : 0.38);
    // Keep subtle film grain on mobile/iGPU too so dark night frames never look flat/muddy
    G.uTone.value = tone === 'aces' ? 2 : tone === 'agx' ? 1 : 0; G.uCon.value = contrast; G.uSat.value = saturation; G.uVig.value = vignette; G.uGrain.value = g.still ? 0 : (isLowPower ? grain * 0.6 : grain);
    G.uCA.value = ca; G.uHal.value = halation; G.uLift.value.set(...lift); G.uGain.value.set(...gain); G.uFade.value = fade; G.uFadeC.value.set(...fadeColor); G.uWarm.value = warm; G.uTime.value = time;
    grade.render(dst);
  };
  const pres = g.pass(HASH + `uniform sampler2D tA; uniform float uBlack; void main(){ vec3 c=texture(tA,vUv).rgb*(1.-uBlack); float n=hash13(vec3(gl_FragCoord.xy,fract(uTime)*61.))+hash13(vec3(gl_FragCoord.xy,fract(uTime)*61.+7.))-1.; o=vec4(c+n/255.,1.); }`, { tA: null, uBlack: 0 });
  g.present = (rt, time = 0, blackout = 0) => { pres.u.tA.value = rt.texture; pres.u.uTime.value = g.still ? 0 : time; pres.u.uBlack.value = blackout; pres.render(null); };
  r.debug.onShaderError = (glc, program, vs, fs) => {
    const log = (s) => (glc.getShaderInfoLog(s) || '').trim();
    const msg = 'shader error: ' + (log(vs) || '') + ' ' + (log(fs) || '') + ' ' + (glc.getProgramInfoLog(program) || '');
    g.errors.push(msg.slice(0, 2000)); console.error(msg.slice(0, 2000));
  };
  return g;
}

// Logical 1920x1080 stage that fills the window: the safe 16:9 box is always visible, extra area extends it.
export function createView() {
  const cam = new THREE.OrthographicCamera(0, 1920, 0, 1080, -1000, 1000);
  const v = {
    x0: 0, y0: 0, w: 1920, h: 1080, x1: 1920, y1: 1080, scale: 1, cam, ppu: 1,
    resize(W, H) {
      const s = Math.min(W / 1920, H / 1080);
      v.scale = s; v.w = W / s; v.h = H / s; v.x0 = (1920 - v.w) / 2; v.y0 = (1080 - v.h) / 2; v.x1 = v.x0 + v.w; v.y1 = v.y0 + v.h;
      cam.left = v.x0; cam.right = v.x1; cam.top = v.y0; cam.bottom = v.y1; cam.updateProjectionMatrix();
    },
    toClip(x, y) { return [(x - v.x0) / v.w * 2 - 1, 1 - (y - v.y0) / v.h * 2]; },
    fromClip(x, y) { return [v.x0 + (x * 0.5 + 0.5) * v.w, v.y0 + (0.5 - y * 0.5) * v.h]; },
  };
  return v;
}

// An overlay layer drawn with the logical orthographic camera.
export class Overlay {
  constructor(gfx, view) { this.gfx = gfx; this.view = view; this.scene = new THREE.Scene(); }
  add(...items) { for (const it of items) this.scene.add(it.mesh || it); return items[0]; }
  render(rt) { const r = this.gfx.r; r.setRenderTarget(rt || null); r.render(this.scene, this.view.cam); }
}
