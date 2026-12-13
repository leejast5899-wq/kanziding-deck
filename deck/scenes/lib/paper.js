// Paper-craft (紙紮 / paper diorama) kit shared by every scene of 《一隻紙做的鳥》.
// Everything is cut paper with thickness, paper grain, a light cream cut edge, wrap lighting and real
// translucency (light from behind glows through tissue paper), lit by ONE key light + an optional lantern.
//
//   const W = paperWorld(scene, { key, keyDir, keyI, sky, ground, fog, density, lamp, lampI, lampR });
//   const m = paperMat(W, { color, color2, trans, gold, emit, grain, sway, inst, ic });   // RawShaderMaterial
//   card(shape|points, depth)  ridge({...})  conifer({...})  broadleaf({...})  bambooStalk({...})
//   cloudCard({...})  backdrop(W, {...})  water(W, {...})  magpie(W, {...})  standee(W, key, {...})  blob(...)
//   scatter(geo, mat, n, fn)  → InstancedMesh (fn(i, R) returns {p,r,s,c})
// Pure functions of time only (uniform uT); no runtime randomness — use rng(seed) at build.
import * as THREE from 'three';
import { lin, rng } from '@engine/engine/util.js';
import { NOISE } from '@engine/engine/glsl.js';
import { P3 } from './kit.js';

export const V3 = (h, k = 1) => new THREE.Color(...lin(h)).multiplyScalar(k);
const vec = (a) => new THREE.Vector3(...a);

// ---------------------------------------------------------------- world lighting
export function paperWorld(scene, { key = '#ffe2b8', keyDir = [0.4, 0.6, 0.5], keyI = 2.2, sky = '#8aa0c8', ground = '#3a2f28', hemiI = 0.35,
  fog = '#9fb2c8', density = 0.02, lamp = '#ffb45e', lampI = 0, lampR = 2, lampP = [0, 1, 0] } = {}) {
  const U = {
    uKeyDir: { value: vec(keyDir).normalize() }, uKeyC: { value: V3(key, keyI) },
    uSkyC: { value: V3(sky, hemiI) }, uGndC: { value: V3(ground, hemiI) },
    uFogC: { value: V3(fog) }, uFogD: { value: density }, uCam: { value: new THREE.Vector3() }, uT: { value: 0 },
    uLampP: { value: vec(lampP) }, uLampC: { value: V3(lamp, lampI) }, uLampR: { value: lampR },
  };
  return {
    U,
    set({ key: k, keyI: ki, keyDir: kd, sky: s, ground: g, hemiI: h, fog: f, density: d, lamp: l, lampI: li, lampR: lr, lampP: lp } = {}) {
      if (k || ki != null) U.uKeyC.value.copy(V3(k || '#ffffff', 1)).multiplyScalar(ki ?? 1);
      if (kd) U.uKeyDir.value.set(...kd).normalize();
      if (s) U.uSkyC.value.copy(V3(s, h ?? 0.35)); if (g) U.uGndC.value.copy(V3(g, h ?? 0.35));
      if (f) U.uFogC.value.copy(V3(f)); if (d != null) U.uFogD.value = d;
      if (l || li != null) U.uLampC.value.copy(V3(l || '#ffb45e', li ?? 1)); if (lr != null) U.uLampR.value = lr; if (lp) U.uLampP.value.set(...lp);
      return this;
    },
    tick(s, cam) { U.uT.value = s.t; U.uCam.value.copy(cam.position); },
  };
}

// ---------------------------------------------------------------- shading
export const PAPER_GLSL = `
uniform vec3 uKeyDir,uKeyC,uSkyC,uGndC,uFogC,uCam,uLampP,uLampC; uniform float uFogD,uT,uLampR;
// paper fibre: three octaves; octaves finer than a pixel are replaced by their mean (.5) — cheaper, and no distant shimmer
float fiber(vec2 p){ float fw=max(length(fwidth(p)),1e-5); float n=vnoise(p*38.)*.5;
  n+= fw*95.<1.  ? vnoise(p*95.+7.)*.3 : .15;
  n+= fw*260.<1. ? vnoise(vec2(p.x*260.,p.y*30.))*.2 : .1; return n; }
vec3 paperShade(vec3 alb,vec3 N,vec3 P,float trans){
  vec3 V=normalize(uCam-P); if(dot(N,V)<0.) N=-N;
  float d=dot(N,uKeyDir); float wrap=max((d+.4)/1.4,0.); wrap*=wrap;
  vec3 amb=mix(uGndC,uSkyC,N.y*.5+.5);
  vec3 c=alb*(amb+uKeyC*wrap);
  float back=max(-dot(V,uKeyDir),0.); c+=alb*uKeyC*trans*(.25+.75*pow(back,3.))*max(-d,0.)*1.4;
  vec3 Lv=uLampP-P; float ld=length(Lv); vec3 L=Lv/max(ld,1e-4); float att=1./(1.+ld*ld/(uLampR*uLampR));
  float dl=dot(N,L); c+=alb*uLampC*att*(max((dl+.3)/1.3,0.)+max(-dl,0.)*trans*1.5);
  return c; }
vec3 fogit(vec3 c,vec3 P){ float z=length(P-uCam); float f=1.-exp(-uFogD*uFogD*z*z); return mix(c,uFogC,clamp(f,0.,1.)); }
`;

const VERT = (inst, ic) => `${P3}
in vec3 position,normal; in vec2 uv; in float face; ${inst ? 'in mat4 instanceMatrix;' : ''} ${ic ? 'in vec3 instanceColor;' : ''}
uniform mat4 modelMatrix,viewMatrix,projectionMatrix; uniform float uT,uSway;
out vec3 vW,vN,vNL,vL; out vec2 vUv; out vec3 vIC; out float vFace;
void main(){ mat4 M=modelMatrix${inst ? '*instanceMatrix' : ''}; vec4 w=M*vec4(position,1.);
  float h=max(position.y,0.); vec3 o=(M*vec4(0.,0.,0.,1.)).xyz;
  w.x+=uSway*h*h*.05*sin(uT*1.1+o.x*.35+o.z*.21); w.z+=uSway*h*h*.03*sin(uT*.8+o.x*.17);
  vW=w.xyz; vN=normalize(mat3(M)*normal); vNL=normal; vL=position; vUv=uv; vFace=face; vIC=${ic ? 'instanceColor' : 'vec3(1.)'};
  gl_Position=projectionMatrix*viewMatrix*w; }`;

// color/color2: the sheet colour varies between the two by a low-frequency mottling (hand-dyed paper).
// trans: 0 card stock … 1 tissue. gold: gold-foil trim along uv edges. emit: self-light (lantern paper) colour*k.
// feather: the card is a feather (uv.y base→tip): colour runs color→color2 along it, with a rachis (shaftC at uv.x=shaft),
//   barbs, a crescent tip (tipC above tipAt; tipAt>1 = none) and a sub-terminal band (bandC, bandW; 0 = none).
//   Its emission is masked to the blue paper only (black hood / white tips / bamboo never glow). rim: back-light rim.
export function paperMat(W, { color = '#e9e1cf', color2 = null, trans = 0.25, gold = 0, emit = null, emitK = 0, grain = 1, sway = 0, inst = false, ic = false, edge = '#f3ecdc', side = THREE.DoubleSide, opacity = 1, mottle = 1.6,
  feather = false, solid = false, shaft = 0.5, shaftC = '#d6b37a', tip = '#f8f4ea', tipAt = 2, band = '#111217', bandW = 0, rim = 0 } = {}) {
  const u = { ...W.U, uC: { value: V3(color) }, uC2: { value: V3(color2 || color) }, uTrans: { value: trans }, uGold: { value: gold }, uEmit: { value: V3(emit || '#000000', emitK) },
    uGrain: { value: grain }, uSway: { value: sway }, uEdge: { value: V3(edge) }, uOp: { value: opacity }, uMot: { value: mottle },
    uFea: { value: feather ? 1 : 0 }, uSolid: { value: solid ? 1 : 0 }, uShaft: { value: shaft }, uShaftC: { value: V3(shaftC) }, uTipC: { value: V3(tip) }, uTipA: { value: tipAt }, uBandC: { value: V3(band) }, uBandW: { value: bandW }, uRim: { value: rim } };
  const m = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: u, side, transparent: opacity < 1, depthWrite: opacity >= 1,
    vertexShader: VERT(inst, ic),
    fragmentShader: `${P3} in vec3 vW,vN,vNL,vL; in vec2 vUv; in vec3 vIC; in float vFace; out vec4 o; ${NOISE} ${PAPER_GLSL}
      uniform vec3 uC,uC2,uEmit,uEdge,uShaftC,uTipC,uBandC; uniform float uTrans,uGold,uGrain,uOp,uMot,uSolid,uFea,uShaft,uTipA,uBandW,uRim;
      void main(){
        float isEdge=(vFace>.5?step(vFace,1.5):1.-smoothstep(.35,.6,abs(vNL.z)))*(1.-uSolid);   // face tag (card(): 1 side, 2 cap) survives baked rotation                       // cut edge of an extruded card
        vec2 gp=vL.xy+vL.z*.7;
        float mo=vnoise(gp*uMot)*.6+vnoise(gp*uMot*3.1+3.)*.4;
        vec3 alb=mix(uC,uC2,smoothstep(.25,.8,mo))*vIC;
        float em=1.;
        if(uFea>.5){                                                          // a feather card
          vec2 f=vUv; float sx=f.x-uShaft;
          alb=mix(uC,uC2,smoothstep(.05,.95,f.y))*vIC;
          float tipB=uTipA+.06*pow(abs(f.x-.5)*2.,2.);                         // crescent-shaped tip
          // barbs: fade out where the stripes get finer than ~2 px (otherwise they turn into moiré)
          float bw=fwidth(f.y*72.); float barb=sin(f.y*72.-abs(sx)*40.); alb*=1.-.08*smoothstep(.3,1.,barb)*(1.-smoothstep(.25,.6,bw));
          float bnd=uBandW>0.?smoothstep(tipB-uBandW-.014,tipB-uBandW,f.y)*(1.-smoothstep(tipB-.012,tipB,f.y)):0.;
          alb=mix(alb,uBandC,bnd); alb=mix(alb,uTipC,smoothstep(tipB-.01,tipB+.01,f.y));
          // rachis: never thinner than ~1 px on screen; when it would be, widen it and lower its contrast (no dotted line)
          float rw=.014*(1.-f.y*.6), sxw=fwidth(sx), rwe=max(rw,sxw*1.2), rk=clamp(rw/rwe,.25,1.);
          alb=mix(alb,uShaftC,(1.-smoothstep(rwe*.55-sxw*.5,rwe+sxw*.5,abs(sx)))*(1.-smoothstep(.88,.98,f.y))*.8*rk);
          alb*=mix(.72,1.,smoothstep(0.,.22,f.y));                             // the tucked-in base sits in shadow
          em=clamp((alb.b-alb.r)*3.,0.,1.)*(.5+.5*(1.-f.y));
        }
        alb*=1.+(fiber(gp+vL.zx*.5)-.5)*.16*uGrain;
        alb=mix(alb,uEdge,isEdge*.85);
        // gold trim: anti-aliased, and faded when the band is thinner than a pixel (no stray orange specks)
        vec2 e=min(vUv,1.-vUv); float em_=min(e.x,e.y), tw=fwidth(em_); float trim=(1.-smoothstep(.0,.035+tw,em_))*uGold*clamp(.035/max(tw*1.5,1e-5),0.,1.);
        vec3 N=normalize(vN); vec3 c=paperShade(alb,N,vW,uTrans*(1.-isEdge));
        if(trim>0.){ vec3 V=normalize(uCam-vW); vec3 H=normalize(uKeyDir+V); float sp=pow(max(dot(N,H),0.),24.); c=mix(c,vec3(1.,.72,.3)*(.35+uKeyC*(.4+2.5*sp)),trim); }
        if(dot(uEmit,uEmit)>0.) c+=uEmit*em*(.85+.15*fiber(gp*.5));          // glowing paper only
        if(uRim>0.){ vec3 Vr=normalize(uCam-vW); c+=(uKeyC*.6+uLampC*.3)*uRim*alb*pow(1.-abs(dot(N,Vr)),3.)*2.; }
        o=vec4(fogit(c,vW),uOp); }`,
  });
  return m;
}

// ---------------------------------------------------------------- geometry
// a flat cut-paper card with thickness from a THREE.Shape or [[x,y],...]
export function card(shape, depth = 0.012) {
  const S = Array.isArray(shape) ? new THREE.Shape(shape.map(([x, y]) => new THREE.Vector2(x, y))) : shape;
  const g = new THREE.ExtrudeGeometry(S, { depth, bevelEnabled: false, curveSegments: 6 });
  g.translate(0, 0, -depth / 2);
  // normalise cap uvs to 0..1 over the shape bbox (for gold trim)
  g.computeBoundingBox(); const bb = g.boundingBox, uv = g.getAttribute('uv'), pos = g.getAttribute('position');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (pos.getX(i) - bb.min.x) / (bb.max.x - bb.min.x || 1), (pos.getY(i) - bb.min.y) / (bb.max.y - bb.min.y || 1));
  // face tag: 2 = cap (sheet), 1 = side (cream cut edge), so merged/rotated cards still shade correctly
  const F = new Float32Array(pos.count).fill(1); for (const gr of g.groups) if (gr.materialIndex === 0) F.fill(2, gr.start, gr.start + gr.count); g.setAttribute('face', new THREE.BufferAttribute(F, 1));
  return g;
}
// merge non-indexed copies (position/normal/uv) — no addons dependency
export function merge(geos) {
  const parts = geos.map((g) => (g.index ? g.toNonIndexed() : g));
  const n = parts.reduce((a, g) => a + g.getAttribute('position').count, 0);
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), T = new Float32Array(n * 2), F = new Float32Array(n); let o = 0;
  for (const g of parts) { const c = g.getAttribute('position').count; P.set(g.getAttribute('position').array, o * 3); N.set(g.getAttribute('normal').array, o * 3); const uv = g.getAttribute('uv'); if (uv) T.set(uv.array, o * 2); const fa = g.getAttribute('face'); if (fa) F.set(fa.array, o); o += c; }
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.BufferAttribute(P, 3)); out.setAttribute('normal', new THREE.BufferAttribute(N, 3)); out.setAttribute('uv', new THREE.BufferAttribute(T, 2)); out.setAttribute('face', new THREE.BufferAttribute(F, 1));
  out.computeBoundingSphere(); return out;
}
const fbm1 = (R) => { const ph = [R() * 10, R() * 10, R() * 10, R() * 10]; return (x) => Math.sin(x * 1.3 + ph[0]) * 0.5 + Math.sin(x * 2.9 + ph[1]) * 0.27 + Math.sin(x * 6.1 + ph[2]) * 0.14 + Math.sin(x * 13.7 + ph[3]) * 0.07; };

// mountain / hill silhouette card: width w, peak height h, base at y=0 extended down by `below`
export function ridge({ w = 40, h = 8, seed = 1, rough = 1, peaks = 1.6, below = 6, steps = 120, depth = 0.04, flat = 0 } = {}) {
  const R = rng(seed), f = fbm1(R), pts = [[-w / 2, -below]];
  for (let i = 0; i <= steps; i++) { const t = i / steps, x = -w / 2 + w * t; const env = Math.pow(Math.sin(Math.PI * t), 0.6 + flat); const y = h * (0.55 * env + 0.45 * env * (0.5 + 0.5 * f(t * peaks * 6))) + rough * 0.18 * h * f(t * 40 + 3) * env; pts.push([x, Math.max(y, 0.02)]); }
  pts.push([w / 2, -below]); return card(pts, depth);
}
// cut-paper conifer: tiers of zig-zag triangles on two crossed cards (Chamaecyparis / 檜木-ish when tall)
export function conifer({ h = 4, r = 1.1, tiers = 5, seed = 2, trunk = 0.12, depth = 0.01 } = {}) {
  const R = rng(seed), pts = [[-trunk, 0], [-trunk, h * 0.16]];
  for (let i = 0; i < tiers; i++) { const t0 = i / tiers, y0 = h * (0.16 + 0.84 * t0), w = r * (1 - t0 * 0.78) * (0.9 + R() * 0.2); pts.push([-w, y0]); pts.push([-w * 0.32, y0 + h * 0.84 / tiers * 0.9]); }
  pts.push([0, h]); const right = pts.slice(1).reverse().map(([x, y]) => [-x, y]); const all = [...pts, ...right, [trunk, 0]];
  const a = card(all, depth), b = card(all, depth); b.rotateY(Math.PI / 2); return merge([a, b]);
}
// broadleaf crown: lumpy blob on two crossed cards + trunk
export function broadleaf({ h = 3, r = 1.4, seed = 3, trunk = 0.14, depth = 0.01 } = {}) {
  const R = rng(seed), f = fbm1(R), pts = [[-trunk, 0], [-trunk, h * 0.42]], cy = h - r, N = 40;
  for (let i = 0; i <= N; i++) { const a = Math.PI * 1.38 - (i / N) * Math.PI * 2.76; const rr = r * (0.82 + 0.18 * f(i * 0.6)) * (1 + 0.12 * Math.sin(i * 1.7)); pts.push([Math.cos(a) * rr * 1.1, cy + Math.sin(a) * rr]); }
  pts.push([trunk, h * 0.42], [trunk, 0]); const a = card(pts, depth), b = card(pts, depth); b.rotateY(Math.PI / 2); return merge([a, b]);
}
// a bamboo stalk: segmented cylinder with nodes, plus a few leaf cards near the top
export function bambooStalk({ h = 8, r = 0.07, seed = 4, leaves = 7 } = {}) {
  const R = rng(seed), parts = []; let y = 0;
  while (y < h) { const seg = 0.55 + R() * 0.25; const c = new THREE.CylinderGeometry(r * 0.96, r, seg * 0.97, 7, 1, true); c.translate(0, y + seg / 2, 0); parts.push(c); const nd = new THREE.CylinderGeometry(r * 1.12, r * 1.12, 0.03, 7); nd.translate(0, y + seg, 0); parts.push(nd); y += seg; }
  for (let i = 0; i < leaves; i++) { const L = 0.5 + R() * 0.4, W = 0.08; const lf = card([[0, 0], [L * 0.3, W], [L, 0], [L * 0.3, -W]], 0.004); lf.rotateZ(-0.5 - R() * 0.6); lf.rotateY(R() * Math.PI * 2); lf.translate(0, h * (0.55 + R() * 0.45), 0); parts.push(lf); }
  return merge(parts);
}
// a puffy cut-paper cloud
export function cloudCard({ w = 4, h = 1.3, seed = 5, depth = 0.02 } = {}) {
  const R = rng(seed), pts = [], N = 7; pts.push([-w / 2, 0]);
  for (let i = 0; i <= N; i++) { const t = i / N, cx = -w / 2 + w * t; const rr = h * (0.35 + 0.65 * Math.sin(Math.PI * t)) * (0.75 + R() * 0.3); for (let k = 0; k <= 6; k++) { const a = Math.PI - (k / 6) * Math.PI; pts.push([cx + Math.cos(a) * w / N * 0.62, Math.sin(a) * rr]); } }
  pts.push([w / 2, 0]); return card(pts, depth);
}
// instanced copies: fn(i, R) → { p:[x,y,z], r:[rx,ry,rz]|ry, s:number|[x,y,z], c:'#hex'|null }
export function scatter(geo, mat, n, fn, seed = 7) {
  const R = rng(seed), mesh = new THREE.InstancedMesh(geo, mat, n), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), p = new THREE.Vector3();
  let col = false;
  for (let i = 0; i < n; i++) { const d = fn(i, R); p.set(...d.p); const r = Array.isArray(d.r) ? d.r : [0, d.r || 0, 0]; q.setFromEuler(e.set(...r)); const sc = d.s ?? 1; if (Array.isArray(sc)) s.set(...sc); else s.setScalar(sc);
    m.compose(p, q, s); mesh.setMatrixAt(i, m); if (d.c) { mesh.setColorAt(i, new THREE.Color(...lin(d.c))); col = true; } }
  mesh.instanceMatrix.needsUpdate = true; if (col) mesh.instanceColor.needsUpdate = true; mesh.frustumCulled = false; return mesh;
}

// ---------------------------------------------------------------- painted paper sky (a big curved backdrop)
export function backdrop(W, { top = '#2b3a66', mid = '#7f8fb5', bottom = '#e8c9a0', horizon = 0.25, sun = null, sunDir = [0, 0.2, -1], sunSize = 0.05, sunColor = '#fff1d0', sunK = 3, stars = 0, radius = 400, grain = 1 } = {}) {
  const geo = new THREE.SphereGeometry(radius, 48, 24); const u = { ...W.U, uTop: { value: V3(top) }, uMid: { value: V3(mid) }, uBot: { value: V3(bottom) }, uHz: { value: horizon },
    uSunD: { value: vec(sunDir).normalize() }, uSunS: { value: sun ? sunSize : 0 }, uSunC: { value: V3(sunColor, sunK) }, uStars: { value: stars }, uGr: { value: grain } };
  const m = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: u, side: THREE.BackSide, depthWrite: false,
    vertexShader: `${P3} in vec3 position; uniform mat4 modelMatrix,viewMatrix,projectionMatrix; uniform vec3 uCam; out vec3 vD; void main(){ vD=position; vec4 w=modelMatrix*vec4(position,1.); w.xyz+=uCam; gl_Position=projectionMatrix*viewMatrix*w; gl_Position.z=gl_Position.w*.9999; }`,
    fragmentShader: `${P3} in vec3 vD; out vec4 o; ${NOISE} uniform vec3 uTop,uMid,uBot,uSunD,uSunC; uniform float uHz,uSunS,uStars,uGr,uT;
      void main(){ vec3 d=normalize(vD); float y=d.y;
        float band=floor((y+.2)*14.+vnoise(d.xz*3.)*.8)/14.;                       // the sky is painted in torn horizontal strips
        float yy=mix(y,band,.55);
        vec3 c=yy>uHz?mix(uMid,uTop,smoothstep(uHz,.75,yy)):mix(uBot,uMid,smoothstep(-.1,uHz,yy));
        vec2 p=vec2(atan(d.x,-d.z)*2.,y*4.); c*=1.+(vnoise(p*40.)-.5)*.06*uGr+(vnoise(p*7.)-.5)*.05*uGr;
        if(uSunS>0.){ float a=acos(clamp(dot(d,uSunD),-1.,1.)); float disk=1.-smoothstep(uSunS*.96,uSunS,a); c=mix(c,uSunC,disk); c+=uSunC*.12*exp(-a*a/(uSunS*uSunS*40.)); }
        if(uStars>0.){ vec2 q=floor(p*90.); float h=fract(sin(dot(q,vec2(12.9898,78.233)))*43758.5453); c+=vec3(1.,.95,.85)*step(.996,h)*uStars*(.6+.4*sin(uT*2.+h*40.))*smoothstep(.0,.3,y); }
        o=vec4(c,1.); }` });
  const mesh = new THREE.Mesh(geo, m); mesh.frustumCulled = false; mesh.renderOrder = -10; return mesh;
}

// ---------------------------------------------------------------- layered paper water (a flat sheet with cut ripples + moving highlights)
export function water(W, { size = [60, 60], color = '#2f6f86', color2 = '#8fd0d8', depth = '#0d2a3a', flow = [0, 0.4], y = 0, trans = 0.2 } = {}) {
  const geo = new THREE.PlaneGeometry(size[0], size[1], 1, 1); geo.rotateX(-Math.PI / 2); geo.translate(0, y, 0);
  const u = { ...W.U, uA: { value: V3(color) }, uB: { value: V3(color2) }, uD: { value: V3(depth) }, uFlow: { value: new THREE.Vector2(...flow) } };
  const m = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: u,
    vertexShader: `${P3} in vec3 position; uniform mat4 modelMatrix,viewMatrix,projectionMatrix; out vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `${P3} in vec3 vW; out vec4 o; ${NOISE} ${PAPER_GLSL} uniform vec3 uA,uB,uD; uniform vec2 uFlow;
      void main(){ vec2 p=vW.xz; vec2 f=p-uFlow*uT;
        float r=vnoise(f*vec2(.35,1.4))*.7+vnoise(f*vec2(.9,3.))*.3;            // stacked cut strips of blue paper
        float strip=floor(r*5.)/5.; vec3 alb=mix(uD,uA,strip); alb=mix(alb,uB,smoothstep(.78,.82,r)*.8);
        alb*=1.+(fiber(p*.6)-.5)*.12;
        vec3 V=normalize(uCam-vW); vec3 R=reflect(-V,vec3(0.,1.,0.)); float sp=pow(max(dot(R,uKeyDir),0.),60.)*smoothstep(.6,.9,vnoise(f*2.));
        vec3 c=paperShade(alb,vec3(0.,1.,0.),vW,0.)+uKeyC*sp*.6;
        vec3 Lv=uLampP-vW; float ld=length(Lv); c+=uLampC*pow(max(dot(reflect(-V,vec3(0.,1.,0.)),Lv/ld),0.),30.)*.4/(1.+ld*ld/(uLampR*uLampR*4.));
        o=vec4(fogit(c,vW),1.); }` });
  return new THREE.Mesh(geo, m);
}

// ---------------------------------------------------------------- soft contact shadow
export function blob(r = 1, a = 0.5, color = '#000000') {
  const g = new THREE.PlaneGeometry(r * 2, r * 2); g.rotateX(-Math.PI / 2);
  const m = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, uniforms: { uA: { value: a }, uC: { value: V3(color) } },
    vertexShader: `${P3} in vec3 position; in vec2 uv; uniform mat4 modelMatrix,viewMatrix,projectionMatrix; out vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.); }`,
    fragmentShader: `${P3} in vec2 vU; out vec4 o; uniform float uA; uniform vec3 uC; void main(){ float d=length(vU-.5)*2.; o=vec4(uC,uA*pow(max(1.-d,0.),1.8)); }` });
  const mesh = new THREE.Mesh(g, m); mesh.position.y = 0.005; mesh.renderOrder = 1; return mesh;
}

// ---------------------------------------------------------------- the 紙紮 Taiwan blue magpie (台灣藍鵲)
// Parametric: every look decision is a number in MAGPIE; override per bird, e.g. magpie(W, { scale, glow, tail: { len: 1.6 } }).
// Built like a real 紙紮: a bamboo frame and a dark under-body, then EVERY feather is its own cut card (instanced):
//   · ~120 contour feathers on the body, coloured by region (black hood over head/throat/upper breast, cerulean back,
//     cobalt flanks deepening to the rump, pale blue-grey belly) with seeded jitter;
//   · per wing 13 flight feathers (6 secondaries + 7 primaries, white crescent tips) + 2 rows of coverts, laid out each
//     frame from (fold, flap): folded they stack along the flank as a ladder of white scallops, spread they fan open;
//   · 5 graduated tail pairs, blue with a black band and white tip, fanning with `tail` and while flying.
// Feather cards carry a rachis (bamboo-coloured shaft), a narrow leading vane, barbs and curl (see paperMat feather).
// Motion is a pure function of t: wing-tip lag on the down-stroke, tail follow-through behind the body bob,
// legs tucked in flight, an idle head turn and a blink every few seconds.
export const MAGPIE = {
  body: { a: 0.30, b: 0.165, c: 0.15 },                                   // egg-shaped torso semi-axes (x = forward)
  head: { r: 0.1, x: 0.38, y: 0.1, eye: 0.02, sx: 1.3, sy: 0.88, sz: 0.84 },
  bill: { len: 0.17, h: 0.062, droop: 0.2 },
  wing: { x: 0.13, y: 0.07, z: 0.17, arm: 0.42, sec: 7, pri: 8, secLen: 0.34, priLen: 0.56, w: 0.10, coverts: 7, rows: 3, fold: 0.2 },
  tail: { x: -0.24, y: 0.01, len: 1.6, pairs: 5, grad: 0.13, w: 0.085, spread: 0.06 },
  color: { hood: '#0d0e13', hood2: '#1e2636', back: '#4e70e6', blue: '#2a47cf', deep: '#18278a', belly: '#d9e3f4', tissue: '#e6edf8', bill: '#e8432d', iris: '#f5d84c',
    tip: '#f8f4ea', band: '#101116', bamboo: '#d6b37a', glow: '#8fd8ff', lantern: '#bfe4ff' },
  debug: { contour: 1, flight: 1, coverts: 1, tail: 1, arm: 1 },                    // visual-debug switches (hide a layer)
  paper: { curl: 0.10, trans: 0.75, rim: 0.45, lift: 0.16, perch: 0.85, droop: 0.25, featherGlow: 0.3, drop: 0.06, belly: 1, edge: '#222b44' },
};
const _M4 = new THREE.Matrix4(), _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3();
function putCard(mesh, i, X, Y, Z, P, w, L) { _M4.makeBasis(_x.copy(X).multiplyScalar(w), _y.copy(Y).multiplyScalar(L), _z.copy(Z)); _M4.setPosition(P); mesh.setMatrixAt(i, _M4); }
// unit feather: base y=0 … tip y=1, width 1; narrow (leading) vane on −x; curls toward −z (the body)
export function featherGeo({ asym = 0.3, curl = 0.1, depth = 0.006 } = {}) {
  const n = 16, pts = [], tr = 0.5 + asym / 2, ld = 0.5 - asym / 2;
  const prof = (y) => (y < 0.14 ? 0.4 + 0.6 * Math.sin((y / 0.14) * Math.PI / 2) : y < 0.7 ? 1 : Math.sqrt(Math.max(0, 1 - ((y - 0.7) / 0.3) ** 2)));
  for (let i = 0; i <= n; i++) pts.push([tr * prof(i / n), i / n]);
  for (let i = n - 1; i >= 0; i--) pts.push([-ld * prof(i / n), i / n]);
  const g = card(pts, depth), p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setZ(i, p.getZ(i) - curl * y * y); }
  g.computeVertexNormals(); return g;
}
export function magpie(W, { scale = 1, glow = 1, ...over } = {}) {
  const P = {}; for (const k in MAGPIE) P[k] = { ...MAGPIE[k], ...(over[k] || {}) };
  const C = P.color, PP = P.paper, B = P.body;
  // FEET: perched feet sit exactly 0.27·scale below the group origin (the contract every scene uses). The legs reach 0.34
  // below the body, so the body rides 0.07 up, and the legs counter the idle bob so the feet stay planted.
  const BASE = 0.07;
  const G = new THREE.Group(), body = new THREE.Group(); body.position.y = BASE; G.add(body);
  const torso = new THREE.Group(); torso.position.y = -PP.drop; body.add(torso);                                   // perched posture tilts this
  // feathers: lighter paper grain (the fibre noise's lattice shows through as a faint grid on small cards)
  const fm = (o) => paperMat(W, { trans: PP.trans, rim: PP.rim, feather: true, grain: 0.45, shaftC: C.bamboo, tip: C.tip, band: C.band, emit: C.glow, emitK: 0, ...o });
  const contourMat = fm({ color: '#d8d8d8', color2: '#ffffff', inst: true, ic: true, shaft: -1, mottle: 2, edge: PP.edge });
  // blue feathers get a deep-blue cut edge (a cream edge reads as bright slivers when a feather is seen edge-on)
  const flightMat = fm({ color: C.deep, color2: C.blue, inst: true, shaft: 0.35, tipAt: 0.82, edge: '#2a3f78' });
  const covMat = fm({ color: '#d0d0d0', color2: '#ffffff', inst: true, ic: true, shaft: -1, edge: PP.edge });   // no gold trim: at bird size it breaks into specks
  const tailMat = fm({ color: C.deep, color2: C.blue, inst: true, shaft: 0.35, tipAt: 0.9, bandW: 0.09, edge: '#2a3f78' });
  const under = paperMat(W, { color: C.tissue, color2: '#d2def2', trans: 0.95, solid: true, emit: C.lantern, emitK: 0, mottle: 3 });
  const black = paperMat(W, { color: C.hood, color2: C.hood2, trans: 0.3, rim: PP.rim, mottle: 4, solid: true });
  const red = paperMat(W, { color: C.bill, color2: '#c9301f', trans: 0.45, rim: 0.3, solid: true });
  const irisM = paperMat(W, { color: C.iris, color2: '#e9c23a', trans: 0.5, emit: C.iris, emitK: 0.12, grain: 0.4 });
  const creamM = paperMat(W, { color: '#efe7d4', trans: 0.3 });
  const bam = paperMat(W, { color: C.bamboo, color2: '#a9824c', trans: 0.1, grain: 1.4 });
  const blackB = new THREE.MeshBasicMaterial({ color: '#050506' });
  const im = (geo, mat, n) => { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; return m; };

  // ---- bamboo frame (always there; the paper covers it) + glowing core
  const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.8, 5), bam); spine.rotation.z = Math.PI / 2; spine.position.set(0.05, 0.02, 0); torso.add(spine);
  for (const xs of [-0.62, -0.3, 0.02, 0.34, 0.66]) { const r = Math.sqrt(1 - xs * xs) * (1 + 0.1 * xs) * 1.015; const t = new THREE.Mesh(new THREE.TorusGeometry(1, 0.05, 4, 18), bam); t.rotation.y = Math.PI / 2; t.scale.set(r * B.c, r * B.b, 0.12); t.position.x = xs * B.a; torso.add(t); }
  for (const ph of [Math.PI, Math.PI - 0.45, Math.PI + 0.45, Math.PI - 0.95, Math.PI + 0.95]) { const t = new THREE.Mesh(new THREE.TorusGeometry(1, 0.035, 4, 28), bam);
    const rr = Math.hypot(B.b * Math.cos(ph), B.c * Math.sin(ph)) * 1.015; t.scale.set(B.a * 1.01, rr, 0.3); t.rotation.x = ph; torso.add(t); }
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 8), new THREE.MeshBasicMaterial({ color: V3(C.glow, 6) })); core.position.set(0.0, 0.02, 0); torso.add(core);

  // ---- under-body: an egg, fuller at the chest
  const ug = new THREE.SphereGeometry(1, 22, 14), up = ug.getAttribute('position');
  for (let i = 0; i < up.count; i++) { const x = up.getX(i), k = 1 + 0.1 * x; up.setXYZ(i, B.a * x, B.b * up.getY(i) * k, B.c * up.getZ(i) * k); }
  ug.computeVertexNormals(); torso.add(new THREE.Mesh(ug, under));
  const surf = (s, ph) => { const r = Math.sqrt(Math.max(1 - s * s, 0)) * (1 + 0.1 * s); const p = new THREE.Vector3(B.a * s, B.b * r * Math.cos(ph), B.c * r * Math.sin(ph));
    return { p, n: new THREE.Vector3(p.x / (B.a * B.a), p.y / (B.b * B.b), p.z / (B.c * B.c)).normalize() }; };
  const lc = (k) => V3(C[k]), cBack = lc('back'), cBlue = lc('blue'), cDeep = lc('deep'), cBelly = lc('belly'), cHood = lc('hood');
  const sat = (x) => Math.min(Math.max(x, 0), 1);
  const regionColor = (p, j) => { const c = cBlue.clone().lerp(cBack, sat(p.y / B.b * 1.2));                 // back lighter on top
    c.lerp(cDeep, sat((-p.x / B.a - 0.25) / 0.6) * 0.7); c.lerp(cBelly, sat((-p.y / B.b - 0.2) / 0.45));      // rump deeper, belly pale
    c.lerp(cHood, sat((p.x - (0.215 - 0.075 * sat(-p.y / B.b + 0.2))) / 0.02));                                                   // crisp black hood edge
    return c.multiplyScalar(0.92 + 0.16 * j); };

  // ---- contour feathers (static, instanced, coloured by region)
  const R = rng(7), CF = [], rows = 11;
  for (let r = 0; r < rows; r++) { const s = 0.9 - r * (1.72 / (rows - 1)), ring = Math.sqrt(1 - s * s), nA = Math.max(7, Math.round(16 * ring + 3));
    for (let j = 0; j < nA; j++) { const ph = ((j + (r % 2) * 0.5) / nA) * Math.PI * 2 + (R() - 0.5) * 0.22, sj = s + (R() - 0.5) * 0.07;
      const a = surf(Math.min(sj + 0.05, 0.98), ph), b = surf(sj - 0.08, ph);
      if (PP.belly && a.p.y < -0.2 * B.b && a.p.x < 0.11 && a.p.x > -0.62 * B.a) continue; const T = b.p.clone().sub(a.p).normalize();
      let Y = T.clone().addScaledVector(a.n, -T.dot(a.n)).normalize(); const Z0 = a.n.clone(), lift = PP.lift * (0.7 + 0.6 * R()) * (1 - 0.8 * sat(s / 0.9));
      const Yl = Y.clone().multiplyScalar(Math.cos(lift)).addScaledVector(Z0, Math.sin(lift)); const Z = Z0.clone().multiplyScalar(Math.cos(lift)).addScaledVector(Y, -Math.sin(lift));
      const X = new THREE.Vector3().crossVectors(Yl, Z); const pos = a.p.clone().addScaledVector(a.n, 0.004 + 0.0024 * (rows - r));
      const spacing = (2 * Math.PI * 0.16 * ring) / nA; CF.push({ X, Y: Yl, Z, pos, w: Math.max(spacing * 1.7, 0.07), L: (0.1 + 0.07 * ring * (1 - 0.3 * Math.max(s, 0))) * (0.85 + 0.3 * R()), c: regionColor(a.p, R()), o: R() }); } }
  CF.sort((u, v) => u.o - v.o);                                                         // reveal order for skin()
  const contour = im(featherGeo({ asym: 0, curl: PP.curl * 0.6 }), contourMat, CF.length);
  CF.forEach((f, i) => { putCard(contour, i, f.X, f.Y, f.Z, f.pos, f.w, f.L); contour.setColorAt(i, f.c); }); torso.add(contour);

  // ---- head: black paper sphere, crest feathers, eyes (iris, pupil, glint, blink), coral bill
  const H = P.head, headG = new THREE.Group(); headG.position.set(H.x - 0.1, H.y - 0.05, 0); torso.add(headG);
  const hc = new THREE.Vector3(0.1, 0.05, 0);                                          // head centre in headG
  const hm = new THREE.Mesh(new THREE.SphereGeometry(H.r, 20, 14), black); hm.position.copy(hc); hm.scale.set(H.sx, H.sy, H.sz); headG.add(hm);
  const neck = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), black); neck.position.set(-0.02, -0.03, 0); neck.scale.set(0.12, 0.12, 0.11); headG.add(neck);
  const crest = im(featherGeo({ asym: 0, curl: 0.15 }), contourMat, 9); headG.add(crest);
  for (let i = 0; i < 9; i++) { const u = i / 8, ph = (u - 0.5) * 1.6, el = 0.35 + (i % 3) * 0.25;
    const d = new THREE.Vector3(-Math.cos(el) * 0.4, Math.sin(el) * 0.9 + 0.1, Math.sin(ph) * 0.6).normalize();
    const pos = hc.clone().add(new THREE.Vector3(d.x * H.r * 1.05, d.y * H.r * 0.92, d.z * H.r * 0.88)); const Y = new THREE.Vector3(-1, -0.25, 0).addScaledVector(d, 0.2).normalize();
    const Z = d.clone().addScaledVector(Y, -d.dot(Y)).normalize(); putCard(crest, i, new THREE.Vector3().crossVectors(Y, Z), Y, Z, pos, 0.07, 0.11 + 0.03 * (1 - Math.abs(u - 0.5)));
    crest.setColorAt(i, cHood.clone().multiplyScalar(0.9 + 0.2 * R())); }
  const eyes = [];
  for (const zs of [-1, 1]) { const d = new THREE.Vector3(0.5, 0.3, 0.8 * zs).normalize(); const pos = hc.clone().add(new THREE.Vector3(d.x * H.r * H.sx, d.y * H.r * H.sy, d.z * H.r * H.sz));
    const e = new THREE.Group(); e.position.copy(pos); e.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), d); headG.add(e);
    const rimC = new THREE.Mesh(new THREE.CircleGeometry(H.eye * 1.3, 20), creamM); rimC.position.z = 0.001; e.add(rimC);
    const lid = new THREE.Group(); lid.position.z = 0.003; e.add(lid);
    const ir = new THREE.Mesh(new THREE.CircleGeometry(H.eye, 20), irisM); lid.add(ir);
    const pu = new THREE.Mesh(new THREE.CircleGeometry(H.eye * 0.45, 16), blackB); pu.position.set(H.eye * 0.12, 0, 0.001); lid.add(pu);
    const gl = new THREE.Mesh(new THREE.CircleGeometry(H.eye * 0.22, 10), new THREE.MeshBasicMaterial({ color: V3('#ffffff', 3) })); gl.position.set(H.eye * 0.35, H.eye * 0.32, 0.002); lid.add(gl); eyes.push(lid); }
  const BL = P.bill;
  const beakGeo = (len, h, w, droop) => { const g = new THREE.ConeGeometry(1, 1, 7); g.translate(0, 0.5, 0); g.rotateZ(-Math.PI / 2); const p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setXYZ(i, x * len, p.getY(i) * h - droop * len * x * x, p.getZ(i) * w); } g.computeVertexNormals(); return g; };
  const bx = hc.x + H.r * H.sx * 0.9;
  const upper = new THREE.Mesh(beakGeo(BL.len, BL.h * 0.55, BL.h * 0.5, BL.droop), red); upper.position.set(bx, hc.y - 0.006, 0); headG.add(upper);
  const lower = new THREE.Mesh(beakGeo(BL.len * 0.8, BL.h * 0.35, BL.h * 0.4, 0.05), red); lower.position.set(bx - 0.005, hc.y - 0.026, 0); headG.add(lower);

  // ---- legs (coral) with toes; tucked back in flight
  const legs = new THREE.Group(); legs.position.set(0.03, -0.16, 0); body.add(legs);
  for (const zs of [-1, 1]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.013, 0.17, 6), red); l.position.set(0, -0.085, 0.045 * zs); legs.add(l);
    for (const [ang, len] of [[0, 0.075], [0.45, 0.06], [-0.45, 0.06], [Math.PI, 0.05]]) { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.007, len, 5), red);
      t.rotation.set(0, -ang, Math.PI / 2); t.position.set(Math.cos(ang) * len / 2, -0.18, 0.045 * zs + Math.sin(ang) * len / 2); legs.add(t); } }

  // ---- wings: flight feathers + coverts + bamboo arm, laid out per frame
  const Wg = P.wing, nF = Wg.sec + Wg.pri, nC = Wg.coverts, nR = Wg.rows;
  const flightGeo = featherGeo({ asym: 0.3, curl: PP.curl * 0.5 }), covGeo = featherGeo({ asym: 0.12, curl: PP.curl });
  const wings = [1, -1].map((side) => { const fl = im(flightGeo, flightMat, nF), cv = im(covGeo, covMat, nC * nR);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.009, 1, 5), bam); torso.add(fl, cv, arm);
    for (let k = 0; k < nC * nR; k++) { const row = Math.floor(k / nC); cv.setColorAt(k, [cBack, cBlue, cBlue][row % 3].clone().lerp(cDeep, row === 2 ? 0.3 : 0).multiplyScalar(0.92 + 0.16 * R())); } return { side, fl, cv, arm }; });
  const U = new THREE.Vector3(-1, 0, 0), Tr = new THREE.Vector3(), V = new THREE.Vector3(), N = new THREE.Vector3(), A = new THREE.Vector3(), Bp = new THREE.Vector3(), D = new THREE.Vector3(), X = new THREE.Vector3(), S = new THREE.Vector3(), Vi = new THREE.Vector3(), Ni = new THREE.Vector3();
  const lrp = (a, b, k) => a + (b - a) * k;
  const plane = (e, side, v, n) => { v.set(0, Math.sin(e), side * Math.cos(e)); n.set(0, Math.cos(e), -side * Math.sin(e)); };
  const TH = new Float32Array(nF);
  function layWing({ side, fl, cv, arm }, t, spread, flap) {
    const a = Math.sin(t * 9) * 0.9 * flap * spread, e0 = lrp(-1.38, 0.1, spread) + a;
    const psi = lrp(0.1, 1.38, spread) - 0.22 * flap * spread * (0.5 + 0.5 * Math.sin(t * 9 + 1.2)), armL = lrp(Wg.fold, Wg.arm, spread);
    S.set(Wg.x, Wg.y, Wg.z * side); plane(e0, side, V, N); A.copy(U).multiplyScalar(Math.cos(psi)).addScaledVector(V, Math.sin(psi));
    arm.position.copy(S).addScaledVector(A, armL / 2).addScaledVector(N, 0.012); arm.quaternion.setFromUnitVectors(_y.set(0, 1, 0), A); arm.scale.set(1, armL, 1);
    for (let i = 0; i < nF; i++) { const isP = i >= Wg.sec, j = i - Wg.sec, u = isP ? j / (Wg.pri - 1) : i / (Wg.sec - 1);
      const f = isP ? 0.7 + 0.3 * u : 0.12 + 0.56 * u;
      const ths = isP ? 0.32 + (psi - 0.32) * 0.98 * u : 0.04 + 0.16 * u; const th = lrp(isP ? 0.16 + 0.1 * u : 0.04 + 0.065 * i, ths, spread); TH[i] = th;
      const ei = e0 + (isP ? Math.sin(t * 9 - 0.9) * 0.3 * flap * spread * (j + 1) / Wg.pri : 0); plane(ei, side, Vi, Ni);
      Bp.copy(S).addScaledVector(A, armL * f).addScaledVector(N, isP ? -0.0025 * j : 0.006 + 0.002 * (Wg.sec - i)).addScaledVector(U, 0.012 * Math.min(i, Wg.sec) * (1 - spread)).addScaledVector(V, 0.014 * Math.min(i, Wg.sec) * (1 - spread));
      D.copy(U).multiplyScalar(Math.cos(th)).addScaledVector(Vi, Math.sin(th)); X.copy(U).multiplyScalar(Math.sin(th)).addScaledVector(Vi, -Math.cos(th));
      const L = (isP ? Wg.priLen * (1 - 0.55 * (u - 0.62) ** 2) * lrp(0.7, 1, spread) : Wg.secLen * (0.92 + 0.08 * u) * lrp(0.85, 1, spread));
      putCard(fl, i, X, D, Ni, Bp, Wg.w * (isP ? 1 - 0.15 * u : 1), L); }
    for (let k = 0; k < nC * nR; k++) { const row = Math.floor(k / nC), u = Math.min(((k % nC) + 0.5 * (row % 2)) / (nC - 0.5), 1), th = TH[Math.round(u * (nF - 1))];
      D.copy(U).multiplyScalar(Math.cos(th)).addScaledVector(V, Math.sin(th)); X.copy(U).multiplyScalar(Math.sin(th)).addScaledVector(V, -Math.cos(th));
      // rows step from the leading edge toward the trailing edge (lesser → median → greater coverts): down the flank when
      // folded, backward when spread. Scales are longer than wide; rows nearer the edge, and coverts nearer the body, lie on top.
      const thc = th + 0.18 * (1 - spread); D.copy(U).multiplyScalar(Math.cos(thc)).addScaledVector(V, Math.sin(thc)); X.copy(U).multiplyScalar(Math.sin(thc)).addScaledVector(V, -Math.cos(thc));
      Tr.copy(V).lerp(U, spread).normalize();
      Bp.copy(S).addScaledVector(A, armL * (0.02 + 0.85 * u)).addScaledVector(Tr, (0.01 + 0.028 * row) * (1 - 0.3 * spread)).addScaledVector(N, 0.03 - 0.007 * row + 0.004 * (1 - u));
      putCard(cv, k, X, D, N, Bp, Wg.w * (0.62 + 0.12 * row), Wg.secLen * [0.22, 0.28, 0.36][row % 3] * lrp(0.85, 1.25, spread) * (1 - 0.15 * u)); }
    fl.instanceMatrix.needsUpdate = cv.instanceMatrix.needsUpdate = true; }

  // ---- tail: graduated pairs, central longest and on top
  const T = P.tail, tailG = new THREE.Group(); tailG.position.set(T.x, T.y, 0); torso.add(tailG);
  const tailM = im(featherGeo({ asym: 0.18, curl: PP.curl * 0.4 }), tailMat, T.pairs * 2); tailG.add(tailM);
  const up0 = new THREE.Vector3(0, 1, 0);
  function layTail(t, tl, flap) { const spr = T.spread * (1 + 3 * tl + 1.5 * flap); let i = 0;
    for (let k = 0; k < T.pairs; k++) for (const s of [1, -1]) {
      const al = s * (0.012 + k * spr) + Math.sin(t * 2.3 - k * 0.45) * 0.02, L = T.len * (1 - T.grad * k);
      D.set(-Math.cos(al), 0, Math.sin(al)); Ni.copy(up0).applyAxisAngle(D, -s * (0.18 + 0.1 * k)); X.crossVectors(D, Ni); if (X.z * s < 0) X.negate();
      Bp.set(0.02, 0.003 * (T.pairs - k), s * 0.006 * k); putCard(tailM, i++, X.negate(), D, Ni, Bp, T.w * (1 - 0.08 * k), L); }
    tailM.instanceMatrix.needsUpdate = true; }

  G.scale.setScalar(scale);
  const DB = P.debug; contour.visible = !!DB.contour; tailM.visible = !!DB.tail; wings.forEach((w) => { w.fl.visible = !!DB.flight; w.cv.visible = !!DB.coverts; w.arm.visible = !!DB.arm; });
  const paperMats = [contourMat, flightMat, covMat, tailMat, under, black, red, irisM, creamM];
  paperMats.forEach((m) => { m.transparent = true; });
  const emitMats = [contourMat, flightMat, covMat, tailMat];
  const NC = CF.length;
  const api = {
    group: G, body, core, mats: { blue: flightMat, white: creamM, black }, params: P,
    // world position of an eye (0 = the bird's right, local −z; 1 = left) — call after pose(); for cameras that frame the eye
    eyeWorld(i, out = new THREE.Vector3()) { G.updateMatrixWorld(true); return eyes[i].getWorldPosition(out); },
    // 0 = bare bamboo frame … 1 = fully papered (contour feathers appear one by one)
    skin(k) { paperMats.forEach((m) => { m.uniforms.uOp.value = k; m.depthWrite = k > 0.98; m.visible = k > 0.01; }); contour.count = Math.round(NC * sat(k * 1.15)); return api; },
    // flap 0..1 wing-beat amplitude, fold 0 spread … 1 folded, glow 0..1 inner lantern, tail extra fan/droop, bob idle, t time
    pose(t, { flap = 0, glow: gl = 1, tail: tl = 0, bob = 1, fold = 0 } = {}) {
      const spread = 1 - fold, a = Math.sin(t * 9) * 0.9 * flap * spread;
      torso.rotation.z = PP.perch * fold * (1 - sat(flap * 2));
      const bobY = Math.sin(t * 1.7) * 0.03 * bob + (flap > 0 ? -a * 0.05 : 0); body.position.y = BASE + bobY;
      for (const w of wings) layWing(w, t, spread, flap);
      layTail(t, tl, flap);
      tailG.rotation.z = 0.12 + tl + Math.sin(t * 2.3) * 0.03 - Math.sin(t * 1.7 - 0.9) * 0.05 * bob + flap * Math.sin(t * 9 - 1.6) * 0.06 + PP.droop * fold;
      legs.rotation.z = -1.25 * sat(flap * 2) * spread; legs.position.y = -0.16 - bobY * (1 - sat(flap * 2));
      headG.rotation.y = 0.22 * Math.sin(t * 0.53 + 0.7) * fold * bob; headG.rotation.z = 0.07 * Math.sin(t * 0.9 + 2) * bob - torso.rotation.z * 0.85;
      const ph = (t * 0.23 + 0.37) % 1, blink = 1 - Math.max(0, 1 - Math.abs(ph - 0.02) / 0.02); for (const e of eyes) e.scale.y = Math.max(blink, 0.08);
      core.material.color.copy(V3(C.glow, 6 * gl)); core.visible = gl > 0.01;
      for (const m of emitMats) m.uniforms.uEmit.value.copy(V3(C.glow, PP.featherGlow * gl)); under.uniforms.uEmit.value.copy(V3(C.lantern, 1.4 * gl));
      return api;
    },
  };
  api.pose(0, { glow });
  return api;
}

// ---------------------------------------------------------------- a paper standee from an embedded PNG (window.__ASSETS[key])
// The card has a front (the art), a cream back, and a cut edge suggested by darkening the alpha rim. Bottom-centre is the origin.
const texCache = {};
export function assetTex(key) {
  if (texCache[key]) return texCache[key];
  const src = (typeof window !== 'undefined' && window.__ASSETS && window.__ASSETS[key]) || null;
  const t = new THREE.Texture(); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (src) { const img = new Image(); img.onload = () => { t.image = img; t.needsUpdate = true; }; img.src = src; }
  texCache[key] = t; return t;
}
export function standee(W, key, { h = 1.75, aspect = 0.5, trans = 0.15 } = {}) {
  const w = h * aspect, geo = new THREE.PlaneGeometry(w, h); geo.translate(0, h / 2, 0);
  const tex = assetTex(key);
  const u = { ...W.U, uTex: { value: tex }, uTrans: { value: trans }, uFlip: { value: 0 }, uSway: { value: 0 } };
  const frag = (back) => `${P3} in vec3 vW,vN,vNL,vL; in vec2 vUv; in vec3 vIC; out vec4 o; ${NOISE} ${PAPER_GLSL} uniform sampler2D uTex; uniform float uTrans,uFlip;
    void main(){ vec2 uv=vec2(mix(vUv.x,1.-vUv.x,uFlip),vUv.y); ${back ? 'uv.x=1.-uv.x;' : ''} vec4 t=texture(uTex,uv); if(t.a<.5) discard;
      float rim=smoothstep(.5,.9,t.a);
      vec3 alb=${back ? 'vec3(.86,.82,.74)' : 'pow(t.rgb,vec3(2.2))'}; alb*=1.+(fiber(vL.xy*.7)-.5)*.1; alb=mix(vec3(.93,.9,.82),alb,rim);
      vec3 c=paperShade(alb,normalize(vN),vW,uTrans); o=vec4(fogit(c,vW),1.); }`;
  const mk = (back) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: u, side: back ? THREE.BackSide : THREE.FrontSide, vertexShader: VERT(false, false), fragmentShader: frag(back) });
  const G = new THREE.Group(), front = new THREE.Mesh(geo, mk(false)), back = new THREE.Mesh(geo, mk(true)); G.add(front, back);
  // contact shadow
  const sh = blob(w * 0.55, 0.45); G.add(sh);
  return { group: G, front, u, flip(f) { u.uFlip.value = f ? 1 : 0; }, shadow: sh };
}
