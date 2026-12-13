// Shared 3D world pieces: sky dome, puffy cloud sea, thread of light, particles, environment maps.
import * as THREE from 'three';
import { NOISE, COLOR } from '../engine/glsl.js';
import { rng, lin, lerp } from '../engine/util.js';

const V3 = (a) => new THREE.Vector3(...a);
const P3 = 'precision highp float; precision highp int;';

// ---------- palettes (sRGB hex → linear in shaders)
export const SKIES = {
  predawn: { zen: '#04071c', mid: '#121a44', hor: '#3a3366', glow: '#7b4f7d', sun: '#ffb38a', sunI: 0.0, sunEl: -0.12, stars: 1, haze: 0.35, cloudLit: '#7a7fb8', cloudShade: '#20264f', cloudRim: '#c8a0c8', fog: '#2b2c5c' },
  dawn: { zen: '#1530c8', mid: '#6d7fe8', hor: '#f6cdb9', glow: '#ffd2a1', sun: '#ffe3b8', sunI: 7, sunEl: 0.06, stars: 0.0, haze: 0.6, cloudLit: '#fff1e4', cloudShade: '#8f98e2', cloudRim: '#ffd8b0', fog: '#c9c3ef' },
  morning: { zen: '#1d3fd6', mid: '#5d79e6', hor: '#c3cbf4', glow: '#ffe7c9', sun: '#fff4e2', sunI: 5, sunEl: 0.32, stars: 0, haze: 0.4, cloudLit: '#ffffff', cloudShade: '#8f9de8', cloudRim: '#fff3e2', fog: '#aeb9ee' },
  golden: { zen: '#22307a', mid: '#9a7fd0', hor: '#ffc59a', glow: '#ffb070', sun: '#ffc98a', sunI: 8, sunEl: 0.03, stars: 0, haze: 0.7, cloudLit: '#ffe1c6', cloudShade: '#7d6fb8', cloudRim: '#ffb47a', fog: '#e0b6b8' },
  night: { zen: '#02040e', mid: '#070d2a', hor: '#1a2150', glow: '#33356e', sun: '#9fb4ff', sunI: 0, sunEl: -0.3, stars: 1.3, haze: 0.2, cloudLit: '#3c4685', cloudShade: '#0d1232', cloudRim: '#6d78c4', fog: '#151b44' },
};
export function skyUniforms(name) {
  const p = SKIES[name]; const el = p.sunEl, az = 0.35;
  return { uZen: V3(lin(p.zen)), uMid: V3(lin(p.mid)), uHor: V3(lin(p.hor)), uGlowC: V3(lin(p.glow)), uSunC: V3(lin(p.sun)), uSunI: p.sunI, uSunDir: new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).normalize(), uStars: p.stars, uHaze: p.haze,
    uCLit: V3(lin(p.cloudLit)), uCShade: V3(lin(p.cloudShade)), uCRim: V3(lin(p.cloudRim)), uFogC: V3(lin(p.fog)) };
}
export function blendSky(dst, a, b, t) {
  const A = skyUniforms(a), B = skyUniforms(b);
  for (const k in A) { if (A[k].isVector3) dst[k].value.lerpVectors(A[k], B[k], t); else dst[k].value = lerp(A[k], B[k], t); }
  dst.uSunDir.value.normalize();
}
const SKY_GLSL = `
uniform vec3 uZen,uMid,uHor,uGlowC,uSunC,uSunDir,uFogC; uniform float uSunI,uStars,uHaze,uT;
vec3 skyCol(vec3 d){ float y=d.y; float e=max(y,0.); vec3 c=mix(uHor,uMid,smoothstep(0.,.28,e)); c=mix(c,uZen,smoothstep(.2,.95,e));
 float m=max(dot(d,uSunDir),0.); float hz=exp(-abs(y)*7.); c+=uGlowC*hz*(.35+.9*pow(m,3.))*uHaze; c=mix(c,uHor*.85,smoothstep(0.,-.25,y));
 c+=uSunC*uSunI*(pow(m,900.)*1.4+pow(m,90.)*.05+pow(m,12.)*.012);
 return c; }
`;
export function makeSky(name = 'dawn', { radius = 9000 } = {}) {
  const U = {}; const su = skyUniforms(name); for (const k in su) U[k] = { value: su[k] };
  U.uT = { value: 0 };
  const mat = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.BackSide, depthWrite: false, uniforms: U,
    vertexShader: `${P3} in vec3 position; uniform mat4 projectionMatrix,modelViewMatrix; out vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position=p.xyww; }`,
    fragmentShader: `${P3} in vec3 vD; out vec4 o; ${NOISE} ${SKY_GLSL}
    vec3 stars(vec3 d){ vec3 c=vec3(0.); for(int l=0;l<2;l++){ float s=l==0?220.:110.; vec2 uv=vec2(atan(d.x,d.z),asin(clamp(d.y,-1.,1.)))*s; vec2 id=floor(uv),f=fract(uv)-.5; vec2 h=hash22(id+float(l)*13.); float b=step(.985-float(l)*.01,h.x); float r=length(f-(h-.5)*.6); float tw=.6+.4*sin(uT*(1.5+h.y*3.)+h.x*40.); c+=b*smoothstep(.10,.0,r)*tw*mix(vec3(.8,.85,1.),vec3(1.,.9,.8),h.y)*(l==0?1.4:2.4); } return c; }
    void main(){ vec3 d=normalize(vD); vec3 c=skyCol(d); if(uStars>0.){ float band=exp(-pow(dot(d,normalize(vec3(.3,.8,-.5))),2.)*9.); c+=stars(d)*uStars*smoothstep(-.02,.2,d.y)*(1.+band); c+=vec3(.06,.07,.14)*band*uStars*fbm(d.xz*6.+d.y*3.)*smoothstep(0.,.3,d.y); } o=vec4(c,1.); }` });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 48, 24), mat); mesh.frustumCulled = false; mesh.renderOrder = -100;
  return { mesh, U, set(n) { const s = skyUniforms(n); for (const k in s) { if (s[k].isVector3) U[k].value.copy(s[k]); else U[k].value = s[k]; } } };
}

// ---------- puffy clouds: clusters of displaced spheres, wrap-lit, rim-lit and fogged into the sky
export function makeClouds(skyU, { seed = 1, count = 110, area = [-900, 900, -1800, 200], y = -60, spread = 1, scale = 1, list = null, detail = 4 } = {}) {
  const R = rng(seed); const inst = [];
  const clouds = list || Array.from({ length: count }, () => ({ x: lerp(area[0], area[1], R()), y: y + (R() - 0.5) * 30 * spread, z: lerp(area[2], area[3], R()), s: (0.6 + R() * R() * 2.2) * scale }));
  clouds.forEach((c, ci) => {
    const n = 6 + Math.floor(R() * 7);
    for (let i = 0; i < n; i++) {
      const a = R() * Math.PI * 2, rr = i === 0 ? 0 : (0.3 + R() * 0.6), big = i === 0 ? 1 : 0.5 + R() * 0.45;
      const r = 38 * c.s * big * (c.rs || 1);
      inst.push(c.x + Math.cos(a) * rr * 52 * c.s * (c.wx || 1.6), c.y + (i === 0 ? 10 : R() * 22) * c.s, c.z + Math.sin(a) * rr * 38 * c.s, r, ci, R(), c.y, 0, c.x, c.y + 10 * c.s, c.z, 70 * c.s * (c.wx || 1.6));
    }
  });
  const geo = new THREE.InstancedBufferGeometry(); const ico = new THREE.IcosahedronGeometry(1, detail);
  geo.index = ico.index; geo.setAttribute('position', ico.getAttribute('position')); geo.setAttribute('normal', ico.getAttribute('normal'));
  const arr = new Float32Array(inst); const ib = new THREE.InstancedInterleavedBuffer(arr, 12, 1);
  geo.setAttribute('iP', new THREE.InterleavedBufferAttribute(ib, 4, 0)); geo.setAttribute('iS', new THREE.InterleavedBufferAttribute(ib, 4, 4)); geo.setAttribute('iC', new THREE.InterleavedBufferAttribute(ib, 4, 8));
  geo.instanceCount = inst.length / 12; geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e7);
  const U = { ...skyU, uFogD: { value: 1 / 2200 }, uLift: { value: 0 }, uCam: { value: new THREE.Vector3() } };
  const mat = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: U,
    vertexShader: `${P3} in vec3 position,normal; in vec4 iP,iS,iC; uniform mat4 projectionMatrix,viewMatrix,modelMatrix; uniform float uT,uLift; out vec3 vN,vW; out float vH,vSeed,vAO; ${NOISE}
    float disp(vec3 p){ return fbm(p*1.6+iS.y*17.+vec3(0.,uT*.03,0.)); }
    void main(){ vec3 p=position; float n=disp(p); float r=iP.w*(1.+(n-.5)*.22); vec3 w=iP.xyz+p*r; float base=iS.z-6.; float flat_=0.; if(w.y<base+r*.12){ w.y=mix(w.y,base+r*.12,.75); flat_=1.; } w.y+=uLift;
      vec3 t1=normalize(cross(p,abs(p.y)<.9?vec3(0,1,0):vec3(1,0,0))), t2=cross(p,t1); float e=.06; float n1=disp(normalize(p+t1*e)), n2=disp(normalize(p+t2*e));
      vec3 nn=normalize(p-(t1*(n1-n)+t2*(n2-n))*.22/e*.5); nn=mix(nn,vec3(0.,-1.,0.),flat_*.6);
      vec4 wp=modelMatrix*vec4(w,1.); vW=wp.xyz; vN=normalize(mat3(modelMatrix)*nn); vH=clamp((w.y-base)/(r*1.7),0.,1.); vSeed=iS.y;
      vec3 toC=iC.xyz-w; float dc=length(toC)/max(iC.w,1.); vAO=clamp(.35+.65*smoothstep(.15,1.05,dc)+.35*max(dot(nn,-normalize(toC)),0.),0.,1.);
      gl_Position=projectionMatrix*viewMatrix*wp; }`,
    fragmentShader: `${P3} in vec3 vN,vW; in float vH,vSeed,vAO; out vec4 o; uniform vec3 uCLit,uCShade,uCRim,uCam; uniform float uFogD; ${NOISE} ${SKY_GLSL}
    void main(){ vec3 N=normalize(vN); vec3 V=normalize(uCam-vW); vec3 L=normalize(uSunDir+vec3(0.,.25,0.)); float wrap=pow(clamp(dot(N,L)*.5+.5,0.,1.),1.6);
      float sky=N.y*.5+.5; float lit=clamp(wrap*.9+.18*sky,0.,1.)*mix(.55,1.,vAO); vec3 c=mix(uCShade*mix(.62,1.,vAO),uCLit,smoothstep(.05,.95,lit)); c*=mix(.78,1.05,smoothstep(0.,.75,vH)); c=mix(c,uCShade*.72,(1.-vH)*.3*(1.-wrap));
      float fr=pow(1.-max(dot(N,V),0.),2.5); float back=pow(max(dot(-V,uSunDir),0.),3.); c+=uCRim*fr*(.06+.9*back)*(.35+.65*wrap)*.55;
      c+=uSunC*uSunI*.012*pow(max(dot(reflect(-L,N),V),0.),8.);
      float d=length(vW-uCam); vec3 vd=normalize(vW-uCam); float f=1.-exp(-d*uFogD); vec3 fc=mix(uFogC,skyCol(vd),.55); c=mix(c,fc,clamp(f,0.,1.)*.92);
      o=vec4(c,1.); }` });
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false;
  mesh.onBeforeRender = (r, s, cam) => { U.uCam.value.setFromMatrixPosition(cam.matrixWorld); };
  return { mesh, U, clouds };
}

// ---------- thread of light: a tube with an HDR core, a soft halo, a moving head
export function makeThread(points, { radius = 1.2, color = '#ffd7a0', intensity = 9, seg = 700, closed = false, halo = 4.5, tension = 0.5 } = {}) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => (p.isVector3 ? p : new THREE.Vector3(...p))), closed, 'catmullrom', tension);
  const U = { uC: { value: new THREE.Vector3(...lin(color)) }, uI: { value: intensity }, uDraw: { value: 1 }, uFrom: { value: 0 }, uT: { value: 0 }, uA: { value: 1 }, uPulse: { value: 1 }, uFlow: { value: 0.12 } };
  const core = new THREE.Mesh(new THREE.TubeGeometry(curve, seg, radius, 10, closed), new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `${P3} in vec3 position,normal; in vec2 uv; uniform mat4 projectionMatrix,modelViewMatrix; uniform mat3 normalMatrix; out vec2 vUv; out vec3 vN,vV; void main(){ vUv=uv; vec4 mv=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `${P3} in vec2 vUv; in vec3 vN,vV; out vec4 o; uniform vec3 uC; uniform float uI,uDraw,uFrom,uT,uA,uPulse,uFlow;
    void main(){ float s=vUv.x; if(s>uDraw||s<uFrom) discard; float f=pow(max(dot(normalize(vN),normalize(vV)),0.),1.2); float head=exp(-(uDraw-s)*90.)*2.5; float pulse=1.+uPulse*.6*pow(.5+.5*sin((s-uT*uFlow)*90.),12.);
      float tail=smoothstep(uFrom,uFrom+.02,s); vec3 c=mix(uC,vec3(1.),.45*f)*uI*(.35+f)*pulse*(1.+head)*tail; o=vec4(c*uA,1.); }` }));
  const HU = { ...U, uH: { value: halo } };
  const glow = new THREE.Mesh(new THREE.TubeGeometry(curve, Math.round(seg / 2), radius * halo, 10, closed), new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: HU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `${P3} in vec3 position,normal; in vec2 uv; uniform mat4 projectionMatrix,modelViewMatrix; uniform mat3 normalMatrix; out vec2 vUv; out vec3 vN,vV; void main(){ vUv=uv; vec4 mv=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `${P3} in vec2 vUv; in vec3 vN,vV; out vec4 o; uniform vec3 uC; uniform float uI,uDraw,uFrom,uA;
    void main(){ float s=vUv.x; if(s>uDraw||s<uFrom) discard; float f=pow(abs(dot(normalize(vN),normalize(vV))),3.); float tail=smoothstep(uFrom,uFrom+.03,s)*smoothstep(uDraw,uDraw-.004,s); o=vec4(uC*uI*.09*f*tail*uA,1.); }` }));
  core.frustumCulled = glow.frustumCulled = false; core.renderOrder = 5; glow.renderOrder = 4;
  const group = new THREE.Group(); group.add(glow, core);
  return { group, curve, U, set(draw, from = 0) { U.uDraw.value = draw; U.uFrom.value = from; group.visible = draw > from + 1e-4 && U.uA.value > 1e-3; }, at: (t) => curve.getPointAt(Math.min(1, Math.max(0, t))) };
}

// ---------- particles: soft glowing points (instanced billboards)
export function makeParticles({ count = 600, box = [400, 200, 400], center = [0, 0, 0], size = [0.6, 2.2], color = '#ffffff', color2 = null, intensity = 2, seed = 3, drift = [0, 4, 0], twinkle = 1, additive = true } = {}) {
  const R = rng(seed), a = new Float32Array(count * 8);
  for (let i = 0; i < count; i++) a.set([(R() - 0.5) * box[0], (R() - 0.5) * box[1], (R() - 0.5) * box[2], lerp(size[0], size[1], R() ** 2), R(), R(), R(), R()], i * 8);
  const geo = new THREE.InstancedBufferGeometry(); const q = new THREE.PlaneGeometry(1, 1); geo.index = q.index; geo.setAttribute('position', q.getAttribute('position'));
  const ib = new THREE.InstancedInterleavedBuffer(a, 8, 1); geo.setAttribute('iP', new THREE.InterleavedBufferAttribute(ib, 4, 0)); geo.setAttribute('iR', new THREE.InterleavedBufferAttribute(ib, 4, 4));
  geo.instanceCount = count; geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e7);
  const U = { uT: { value: 0 }, uC: { value: V3(lin(color)) }, uC2: { value: V3(lin(color2 || color)) }, uI: { value: intensity }, uA: { value: 1 }, uBox: { value: V3(box) }, uCtr: { value: V3(center) }, uDrift: { value: V3(drift) }, uTw: { value: twinkle }, uScale: { value: 1 } };
  const mat = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: U, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    vertexShader: `${P3} in vec3 position; in vec4 iP,iR; uniform mat4 projectionMatrix,modelViewMatrix; uniform float uT,uScale; uniform vec3 uBox,uCtr,uDrift; out vec2 vQ; out vec4 vR;
    void main(){ vec3 p=iP.xyz+uDrift*uT*(.4+iR.x)+vec3(sin(uT*.3+iR.y*9.),cos(uT*.23+iR.z*7.),sin(uT*.27+iR.w*5.))*3.; p=mod(p+uBox*.5,uBox)-uBox*.5+uCtr; vec4 mv=modelViewMatrix*vec4(p,1.); mv.xy+=position.xy*iP.w*uScale; vQ=position.xy*2.; vR=iR; gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `${P3} in vec2 vQ; in vec4 vR; out vec4 o; uniform vec3 uC,uC2; uniform float uI,uA,uT,uTw; void main(){ float r=length(vQ); float a=exp(-r*r*5.)*smoothstep(1.,.6,r); float tw=1.-uTw*.5+uTw*.5*sin(uT*(1.+vR.x*3.)+vR.y*30.); vec3 c=mix(uC,uC2,vR.z)*uI*tw; o=vec4(c*a*uA,a*uA); }` });
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.renderOrder = 8;
  return { mesh, U };
}

// ---------- environment map for glass/crystal: a gradient room with soft light panels
export function makeEnv(gfx, { top = '#3b4ad0', bottom = '#f2d3c4', horizon = '#ffffff', lights = [[[0.4, 0.8, 0.5], '#ffffff', 6, 0.5], [[-0.7, 0.3, -0.6], '#9fb0ff', 3, 0.6]] } = {}) {
  const sc = new THREE.Scene();
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { a: { value: V3(lin(top)) }, b: { value: V3(lin(bottom)) }, h: { value: V3(lin(horizon)) } },
    vertexShader: 'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'varying vec3 vD; uniform vec3 a,b,h; void main(){ vec3 d=normalize(vD); vec3 c=d.y>0.?mix(h,a,pow(d.y,.6)):mix(h,b,pow(-d.y,.5)); gl_FragColor=vec4(c,1.); }' });
  sc.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), m));
  for (const [dir, col, I, sz] of lights) {
    const l = new THREE.Mesh(new THREE.PlaneGeometry(sz * 30, sz * 30), new THREE.MeshBasicMaterial({ color: new THREE.Color(...lin(col)).multiplyScalar(I), side: THREE.DoubleSide }));
    l.position.set(...dir).normalize().multiplyScalar(40); l.lookAt(0, 0, 0); sc.add(l);
  }
  const pm = new THREE.PMREMGenerator(gfx.r); const rt = pm.fromScene(sc, 0.03); pm.dispose();
  return rt.texture;
}

export function crystal(env, o = {}) {
  return new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 0, roughness: 0.06, transmission: 1, thickness: 2.5, ior: 1.5, envMap: env, envMapIntensity: 1.4,
    attenuationColor: new THREE.Color(...lin(o.tint || '#bcd4ff')), attenuationDistance: o.att ?? 6, iridescence: o.irid ?? 0.35, iridescenceIOR: 1.3, clearcoat: 1, clearcoatRoughness: 0.05, specularIntensity: 1, dispersion: o.dispersion ?? 0.6, ...(o.extra || {}) });
}

// world-space caption that faces the camera
export function billboard(obj, cam) { obj.quaternion.copy(cam.quaternion); }

// simple camera rig: position/target keyframes on a time axis with Catmull-Rom interpolation
export function camPath(keys) {
  const P = new THREE.CatmullRomCurve3(keys.map((k) => V3(k.p))), Tg = new THREE.CatmullRomCurve3(keys.map((k) => V3(k.t))); const n = keys.length - 1;
  return (u, cam) => { u = Math.min(1, Math.max(0, u)); cam.position.copy(P.getPoint(u)); cam.lookAt(Tg.getPoint(u)); if (keys[0].fov) { const i = Math.min(n - 1, Math.floor(u * n)), f = u * n - i; cam.fov = lerp(keys[i].fov, keys[i + 1].fov, f); cam.updateProjectionMatrix(); } };
}

// frosted glass card (custom shader: frosted body, bright rim, fresnel, soft inner gradient)
export function glassCard(w, h, { tint = '#ffffff', rim = '#ffe2bf', alpha = 0.22, radius = 0.08, glow = 1.6 } = {}) {
  const U = { uTint: { value: V3(lin(tint)) }, uRim: { value: V3(lin(rim)) }, uA: { value: alpha }, uR: { value: radius }, uSize: { value: new THREE.Vector2(w, h) }, uFade: { value: 1 }, uGlow: { value: glow }, uT: { value: 0 } };
  const m = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `${P3} in vec3 position,normal; in vec2 uv; uniform mat4 projectionMatrix,modelViewMatrix; uniform mat3 normalMatrix; out vec2 vUv; out vec3 vN,vV; void main(){ vUv=uv; vec4 mv=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `${P3} in vec2 vUv; in vec3 vN,vV; out vec4 o; uniform vec3 uTint,uRim; uniform float uA,uR,uFade,uGlow,uT; uniform vec2 uSize; ${NOISE}
    float sdr(vec2 p,vec2 b,float r){ vec2 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
    void main(){ vec2 p=(vUv-.5)*uSize; float r=uR*min(uSize.x,uSize.y); float d=sdr(p,uSize*.5,r); float px=fwidth(d); float m=smoothstep(px,-px,d); if(m<.001) discard;
      float edge=exp(-abs(d)/(min(uSize.x,uSize.y)*.012)); float fr=pow(1.-abs(dot(normalize(vN),normalize(vV))),2.);
      float grad=.6+.4*vUv.y; float n=vnoise(vUv*vec2(uSize.x,uSize.y)*.8)*.06;
      float sweep=exp(-pow((vUv.x+vUv.y*.4-fract(uT*.08)*2.)*4.,2.))*.25;
      vec3 c=uTint*(uA*(grad+n)+sweep)+uRim*(edge*uGlow+fr*.25); float a=clamp(uA*(.8+.2*grad)+edge*.5+fr*.2,0.,1.)*m*uFade;
      o=vec4(c*m*uFade,a); }` });
  return { mesh: new THREE.Mesh(new THREE.PlaneGeometry(w, h), m), U };
}

// small glowing orb (billboard)
export function orb({ color = '#ffd9a8', size = 10, intensity = 8 } = {}) {
  const U = { uC: { value: V3(lin(color)) }, uI: { value: intensity }, uA: { value: 1 } };
  const m = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `${P3} in vec3 position; uniform mat4 projectionMatrix,modelViewMatrix; out vec2 vQ; void main(){ vec4 mv=modelViewMatrix*vec4(0.,0.,0.,1.); mv.xy+=position.xy*${(size).toFixed(2)}; vQ=position.xy*2.; gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `${P3} in vec2 vQ; out vec4 o; uniform vec3 uC; uniform float uI,uA; void main(){ float r=length(vQ); float a=exp(-r*r*7.)+.25*exp(-r*r*1.4); a*=smoothstep(1.,.85,r); o=vec4(uC*uI*a*uA,1.); }` });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m); mesh.renderOrder = 9; mesh.frustumCulled = false;
  return { mesh, U };
}
