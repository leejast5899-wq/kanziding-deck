// Interior-set helpers for the "desk" scenes (stateless, garage, hands): a small physically-flavoured lighting
// model with up to 8 spot/point lights shared by every custom surface, a material factory, a raymarched
// volumetric spot beam, lamp-lit dust motes, soft contact shadows, bokeh orbs and content-keyed canvas textures.
// Everything is a pure function of the uniforms the scene sets each frame.
import * as THREE from 'three';
import { NOISE } from '@engine/engine/glsl.js';
import { rng, lin } from '@engine/engine/util.js';
import { fontCss } from '@engine/engine/text.js';
import { P3, V } from './kit.js';

const NL = 8;
const v3 = (a) => new THREE.Vector3(...a);

// room({ sky, gnd, ambI, fog, density }) → { U, GLSL, light(i, {p, d, color, I, outer, inner, soft}), setCam(cam) }
// Light i: spot when `d` and `outer` (deg) given, else point. Intensity falls off as 1/(d² + soft).
export function room({ sky = '#1b2233', gnd = '#0d0907', ambI = 0.25, fog = '#07080c', density = 0.08 } = {}) {
  const U = {
    uLP: { value: Array.from({ length: NL }, () => new THREE.Vector3(0, -99, 0)) },
    uLD: { value: Array.from({ length: NL }, () => new THREE.Vector3(0, -1, 0)) },
    uLC: { value: Array.from({ length: NL }, () => new THREE.Vector3()) },
    uLK: { value: Array.from({ length: NL }, () => new THREE.Vector3(-2, -1.9, 0.05)) },
    uSky: { value: V(sky, ambI) }, uGnd: { value: V(gnd, ambI) }, uFogC: { value: V(fog) }, uFogD: { value: density },
    uCam: { value: new THREE.Vector3() }, uT: { value: 0 },
  };
  const light = (i, { p, d = null, color = '#ffffff', I = 1, outer = 0, inner = 0, soft = 0.05 } = {}) => {
    if (p) U.uLP.value[i].set(...p);
    if (d) U.uLD.value[i].set(...d).normalize();
    { const c = V(color, I); U.uLC.value[i].set(c.r, c.g, c.b); }
    if (outer) U.uLK.value[i].set(Math.cos(outer * Math.PI / 180), Math.cos((inner || outer * 0.6) * Math.PI / 180), soft);
    else if (p) U.uLK.value[i].set(-2, -1.9, soft);
  };
  const GLSL = `
uniform vec3 uLP[${NL}],uLD[${NL}],uLC[${NL}],uLK[${NL}]; uniform vec3 uSky,uGnd,uFogC,uCam; uniform float uFogD,uT;
float lk(int i,vec3 P){ vec3 L=uLP[i]-P; float d2=dot(L,L); vec3 l=L*inversesqrt(d2); return smoothstep(uLK[i].x,uLK[i].y,dot(-l,uLD[i]))/(d2+uLK[i].z); }
vec3 litV(vec3 alb,vec3 N,vec3 P,vec3 V,float rough,float metal){
  vec3 dif=alb*(1.-metal); vec3 F0=mix(vec3(.04),alb,metal); float r2=max(rough*rough,.003); float sh=2./r2-2.;
  vec3 amb=mix(uGnd,uSky,N.y*.5+.5); float fv=pow(1.-max(dot(N,V),0.),5.);
  vec3 c=dif*amb+amb*(F0+(1.-F0)*fv)*(1.-rough)*.6;
  for(int i=0;i<${NL};i++){ vec3 L=uLP[i]-P; float d2=dot(L,L); vec3 l=L*inversesqrt(d2);
    float k=smoothstep(uLK[i].x,uLK[i].y,dot(-l,uLD[i]))/(d2+uLK[i].z); if(k<=0.) continue;
    float nl=max(dot(N,l),0.); vec3 H=normalize(l+V); float nh=max(dot(N,H),0.);
    vec3 F=F0+(1.-F0)*pow(1.-max(dot(H,V),0.),5.);
    c+=uLC[i]*k*(dif*nl+F*pow(nh,sh)*(sh+8.)*.04*nl); }
  return c; }
vec3 lit(vec3 alb,vec3 N,vec3 P,float rough,float metal){ return litV(alb,N,P,normalize(uCam-P),rough,metal); }
vec3 fogit(vec3 c,vec3 P){ float z=length(P-uCam); float f=1.-exp(-uFogD*uFogD*z*z); return mix(c,uFogC,clamp(f,0.,1.)); }
`;
  return { U, GLSL, light, setCam(cam) { U.uCam.value.copy(cam.position); } };
}

// surf(R, opts): RawShaderMaterial lit by room R. opts:
//  color, rough, metal, emissive [hex,k], alpha, uniforms, decl (frag decls), frag (frag body: may set alb, rough, metal, ao, em, alpha, N),
//  vdecl/vbody (vertex: may edit p, n before transform), inst (InstancedMesh), mirror (reflect lighting about y=0), side, transparent, blending, depthWrite
export function surf(R, o = {}) {
  const U = { ...R.U, uAlb: { value: V(o.color || '#808080') }, uRough: { value: o.rough ?? 0.6 }, uMetal: { value: o.metal ?? 0 }, uEm: { value: o.emissive ? V(o.emissive[0], o.emissive[1] ?? 1) : new THREE.Vector3() }, uAlpha: { value: o.alpha ?? 1 }, ...(o.uniforms || {}) };
  const defs = (o.inst ? '#define INST\n' : '') + (o.mirror ? '#define MIRROR\n' : '');
  const m = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: U, side: o.side ?? THREE.FrontSide, transparent: !!o.transparent, depthWrite: o.depthWrite ?? !o.transparent, blending: o.blending ?? THREE.NormalBlending,
    vertexShader: `${P3}
${defs} in vec3 position,normal; in vec2 uv; uniform mat4 projectionMatrix,viewMatrix,modelMatrix; uniform float uT;
      #ifdef INST
      in mat4 instanceMatrix;
      #endif
      out vec3 vW,vN,vL; out vec2 vUv; ${o.vdecl || ''}
      void main(){ vec3 p=position,n=normal; vUv=uv; vL=position; ${o.vbody || ''}
        #ifdef INST
        mat4 M=modelMatrix*instanceMatrix;
        #else
        mat4 M=modelMatrix;
        #endif
        vec4 w=M*vec4(p,1.); vW=w.xyz; vN=mat3(M)*n; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `${P3}
${defs} in vec3 vW,vN,vL; in vec2 vUv; out vec4 o; uniform vec3 uAlb,uEm; uniform float uRough,uMetal,uAlpha;
      ${NOISE} ${R.GLSL} ${o.decl || ''}
      void main(){ vec3 N=normalize(vN); if(!gl_FrontFacing) N=-N; vec3 alb=uAlb; float rough=uRough,metal=uMetal,ao=1.,alpha=uAlpha; vec3 em=uEm; vec3 P=vW;
        ${o.frag || ''}
        #ifdef MIRROR
        vec3 Pl=vec3(P.x,-P.y,P.z); vec3 Nl=vec3(N.x,-N.y,N.z); vec3 Cm=vec3(uCam.x,-uCam.y,uCam.z); vec3 c=litV(alb,Nl,Pl,normalize(Cm-Pl),rough,metal)*ao+em;
        #else
        vec3 c=lit(alb,N,P,rough,metal)*ao+em;
        #endif
        ${o.post || ''}
        o=vec4(fogit(c,vW),alpha); }` });
  m.userData.make = (extra) => surf(R, { ...o, ...extra, uniforms: Object.fromEntries(Object.entries(U).filter(([k]) => !(k in R.U))) });
  return m;
}

// A mirrored copy of `src` (Object3D tree) for fake planar reflections in a floor at y=0. Materials made by surf() get
// a MIRROR variant that shares their uniforms; other materials are reused as-is.
export function mirrorOf(src) {
  const cache = new Map();
  const g = src.clone(true);
  g.traverse((o) => { if (o.isMesh && o.material && o.material.userData.make) { const m = o.material; if (!cache.has(m)) cache.set(m, m.userData.make({ mirror: true })); o.material = cache.get(m); } });
  return g;
}

// soft contact shadow: multiply-blended blurred rectangle on a horizontal surface
export function contact(w, h, { k = 0.75, round = 0.55 } = {}) {
  const U = { uK: { value: k } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: U, transparent: true, depthWrite: false, blending: THREE.MultiplyBlending, premultipliedAlpha: true,
    vertexShader: `${P3} in vec3 position; in vec2 uv; uniform mat4 projectionMatrix,modelViewMatrix; out vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `${P3} in vec2 vUv; out vec4 o; uniform float uK; void main(){ vec2 d=abs(vUv-.5)*2.; vec2 q=max(d-${(1 - round).toFixed(2)},0.)/${round.toFixed(2)}; float a=smoothstep(1.,0.,length(q)); a*=a; o=vec4(vec3(1.-uK*a),1.); }` }));
  m.rotation.x = -Math.PI / 2; m.renderOrder = 2; m.U = U;
  return m;
}

// Raymarched spot beam: a cone mesh (apex at origin, opening along -Y, length len, half-angle deg) drawn back-faces,
// integrating the room light `li` along the view ray with drifting dust noise. Place with .position/.quaternion.
export function beam(R, li, { len = 1, angle = 30, density = 0.06, color = null, steps = 20, floorY = -1e4 } = {}) {
  const r = Math.tan(angle * Math.PI / 180) * len;
  const geo = new THREE.ConeGeometry(r * 1.05, len, 48, 1, true); geo.translate(0, -len / 2, 0);
  const U = { ...R.U, uDen: { value: density }, uTint: { value: color ? V(color) : new THREE.Vector3(1, 1, 1) }, uLi: { value: li } };
  const m = new THREE.Mesh(geo, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: U, side: THREE.BackSide, transparent: true, depthWrite: false, depthTest: floorY < -1e3, blending: THREE.AdditiveBlending,
    vertexShader: `${P3} in vec3 position; uniform mat4 projectionMatrix,viewMatrix,modelMatrix; out vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `${P3} in vec3 vW; out vec4 o; uniform float uDen; uniform vec3 uTint; uniform int uLi; ${NOISE} ${R.GLSL}
      void main(){ vec3 ro=uCam, rd=vW-uCam; float L=length(rd); rd/=L; if(rd.y<0.) L=min(L,(${floorY.toFixed(4)}-ro.y)/rd.y); if(L<=0.) discard; float t0=max(0.,L-${(len * 2.4).toFixed(2)}); float dt=(L-t0)/${steps}.;
        float j=hash12(gl_FragCoord.xy+fract(uT*13.)*0.); vec3 acc=vec3(0.);
        for(int i=0;i<${steps};i++){ vec3 p=ro+rd*(t0+(float(i)+j)*dt); float k=lk(uLi,p); if(k>0.){ float n=.55+.9*vnoise(p*7.+vec3(0.,uT*.05,uT*.03))*vnoise(p*23.-vec3(uT*.04,0.,0.)); acc+=uLC[uLi]*k*n; } }
        acc*=dt*uDen*uTint; o=vec4(acc,1.); }` }));
  m.renderOrder = 7; m.frustumCulled = false;
  return m;
}

// Dust motes lit only where room lights reach them (bright in beams, invisible in the dark).
export function motes(R, { only = -1, count = 400, box = [1, 1, 1], center = [0, 0, 0], size = [0.002, 0.006], gain = 1, seed = 5, drift = [0.01, 0.015, 0.008], color = '#ffffff' } = {}) {
  const Rn = rng(seed), a = new Float32Array(count * 8);
  for (let i = 0; i < count; i++) a.set([(Rn() - 0.5) * box[0], (Rn() - 0.5) * box[1], (Rn() - 0.5) * box[2], size[0] + (size[1] - size[0]) * Rn() ** 2, Rn(), Rn(), Rn(), Rn()], i * 8);
  const geo = new THREE.InstancedBufferGeometry(); const q = new THREE.PlaneGeometry(1, 1); geo.index = q.index; geo.setAttribute('position', q.getAttribute('position'));
  const ib = new THREE.InstancedInterleavedBuffer(a, 8, 1); geo.setAttribute('iP', new THREE.InterleavedBufferAttribute(ib, 4, 0)); geo.setAttribute('iR', new THREE.InterleavedBufferAttribute(ib, 4, 4));
  geo.instanceCount = count; geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
  const U = { ...R.U, uBox: { value: v3(box) }, uCtr: { value: v3(center) }, uDrift: { value: v3(drift) }, uGain: { value: gain }, uTint: { value: V(color) } };
  const m = new THREE.Mesh(geo, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `${P3} in vec3 position; in vec4 iP,iR; uniform mat4 projectionMatrix,viewMatrix; uniform vec3 uBox,uCtr,uDrift; out vec2 vQ; out vec3 vC; ${R.GLSL}
      void main(){ vec3 p=iP.xyz+uDrift*uT*(.5+iR.x)+vec3(sin(uT*.31+iR.y*9.),cos(uT*.23+iR.z*7.),sin(uT*.27+iR.w*5.))*.02; p=mod(p+uBox*.5,uBox)-uBox*.5+uCtr;
        vec3 c=vec3(0.); ${only >= 0 ? `c=uLC[${only}]*lk(${only},p);` : `for(int i=0;i<${NL};i++) c+=uLC[i]*lk(i,p);`} float tw=.6+.4*sin(uT*(1.+iR.x*2.)+iR.y*30.); vC=c*tw;
        vec4 mv=viewMatrix*vec4(p,1.); mv.xy+=position.xy*iP.w; vQ=position.xy*2.; gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `${P3} in vec2 vQ; in vec3 vC; out vec4 o; uniform float uGain; uniform vec3 uTint; void main(){ float r=length(vQ); float a=exp(-r*r*6.)*smoothstep(1.,.5,r); o=vec4(vC*uTint*a*uGain,1.); }` }));
  m.frustumCulled = false; m.renderOrder = 8; m.U = U;
  return m;
}

// Out-of-focus bokeh discs (camera-facing, additive, with a soft bright rim like a real lens).
export function bokeh({ list = [], fog = null } = {}) {
  const n = list.length, a = new Float32Array(n * 8);
  list.forEach(([x, y, z, s, c, k], i) => { const C = lin(c); a.set([x, y, z, s, C[0] * k, C[1] * k, C[2] * k, i * 0.37], i * 8); });
  const geo = new THREE.InstancedBufferGeometry(); const q = new THREE.PlaneGeometry(1, 1); geo.index = q.index; geo.setAttribute('position', q.getAttribute('position'));
  const ib = new THREE.InstancedInterleavedBuffer(a, 8, 1); geo.setAttribute('iP', new THREE.InterleavedBufferAttribute(ib, 4, 0)); geo.setAttribute('iC', new THREE.InterleavedBufferAttribute(ib, 4, 4));
  geo.instanceCount = n; geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
  const U = { uA: { value: 1 }, uT: { value: 0 } };
  const m = new THREE.Mesh(geo, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: U, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
    vertexShader: `${P3} in vec3 position; in vec4 iP,iC; uniform mat4 projectionMatrix,viewMatrix; uniform float uT; out vec2 vQ; out vec4 vC;
      void main(){ vec4 mv=viewMatrix*vec4(iP.xyz,1.); mv.xy+=position.xy*iP.w; vQ=position.xy*2.; vC=iC; vC.rgb*=.85+.15*sin(uT*.6+iC.w*9.); gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `${P3} in vec2 vQ; in vec4 vC; out vec4 o; uniform float uA; void main(){ float r=length(vQ); float d=smoothstep(1.,.93,r); float rim=smoothstep(.75,.97,r)*d; float a=d*(.55+.45*rim); o=vec4(vC.rgb*a*uA,1.); }` }));
  m.frustumCulled = false; m.renderOrder = 1; m.U = U;
  return m;
}

// Canvas texture redrawn only when `key` changes. draw(c2d, W, H). Use cfont(weight,size,fam) for engine fonts.
export function canvasTex(W, H, { srgb = true } = {}) {
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d');
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; tex.anisotropy = 8;
  tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter;
  let last = null;
  return { tex, c, W, H, draw(key, fn) { if (key === last) return false; last = key; c.clearRect(0, 0, W, H); fn(c, W, H); tex.needsUpdate = true; return true; } };
}
export const cfont = (w, size, fam = 'sans') => fontCss(w, size, fam);

// rounded-rect path helper for canvas drawings
export function rrect(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }

export { V };
