// shatter: the outgoing frame cracks into ~200 Voronoi crystal slabs that spin and fall away in perspective.
// Fronts keep the picture; edges and backs are icy glass with fresnel, specular and a chromatic fringe.
import * as THREE from 'three';
import { COLOR, NOISE } from '../engine/glsl.js';
import { mipSlot, lin, sm } from './common.js';

const A0 = 16 / 9; // metric used to build the cells (u*A0, v)
const IMPACT = [0.6, 0.56];

function rng(seed) { let t = seed >>> 0; return () => { t = (t + 0x6d2b79f5) | 0; let r = Math.imul(t ^ (t >>> 15), 1 | t); r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r; return ((r ^ (r >>> 14)) >>> 0) / 4294967296; }; }

function clip(poly, nx, ny, off) { // keep nx*x+ny*y <= off
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const da = a[0] * nx + a[1] * ny - off, db = b[0] * nx + b[1] * ny - off;
    if (da <= 0) out.push(a);
    if ((da < 0 && db > 0) || (da > 0 && db < 0)) { const t = da / (da - db); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
  }
  return out;
}

function buildCells() {
  const R = rng(20261126), seeds = [];
  const NX = 17, NY = 10;
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) seeds.push([((i + 0.15 + 0.7 * R()) / NX) * A0, (j + 0.15 + 0.7 * R()) / NY]);
  for (let k = 0; k < 34; k++) { const a = R() * Math.PI * 2, r = Math.pow(R(), 1.6) * 0.22; seeds.push([IMPACT[0] * A0 + Math.cos(a) * r * 1.2, IMPACT[1] + Math.sin(a) * r]); }
  const cells = [];
  for (let i = 0; i < seeds.length; i++) {
    let poly = [[0, 0], [A0, 0], [A0, 1], [0, 1]];
    const s = seeds[i];
    for (let j = 0; j < seeds.length && poly.length > 2; j++) {
      if (i === j) continue;
      const o = seeds[j], dx = o[0] - s[0], dy = o[1] - s[1];
      if (dx * dx + dy * dy > 0.16) continue;
      const mx = (o[0] + s[0]) / 2, my = (o[1] + s[1]) / 2;
      poly = clip(poly, dx, dy, dx * mx + dy * my);
    }
    if (poly.length < 3) continue;
    let cx = 0, cy = 0; for (const v of poly) { cx += v[0]; cy += v[1]; } cx /= poly.length; cy /= poly.length;
    cells.push({ poly: poly.map(([x, y]) => [x / A0, y]), c: [cx / A0, cy], r: [R(), R(), R(), R()] });
  }
  return cells;
}

function buildGeometry() {
  const cells = buildCells();
  const P = [], C = [], N = [], F = [], E = [], Rn = [], T = [], idx = [];
  let dmax = 0; for (const c of cells) dmax = Math.max(dmax, Math.hypot((c.c[0] - IMPACT[0]) * A0, c.c[1] - IMPACT[1]));
  const push = (u, v, z, c, n, f, e, cell) => { P.push(u, v, z); C.push(c[0], c[1]); N.push(n[0], n[1], n[2]); F.push(f); E.push(e); Rn.push(...cell.r); T.push(cell.t); return P.length / 3 - 1; };
  for (const cell of cells) {
    const d = Math.hypot((cell.c[0] - IMPACT[0]) * A0, cell.c[1] - IMPACT[1]) / dmax;
    cell.t = 0.07 + 0.36 * d + 0.04 * cell.r[3];
    const pl = cell.poly, n = pl.length;
    for (const z of [1, -1]) { // front (toward camera) and back
      const ci = push(cell.c[0], cell.c[1], z, cell.c, [0, 0, z], z > 0 ? 0 : 1, 1, cell);
      const ring = pl.map(([u, v]) => push(u, v, z, cell.c, [0, 0, z], z > 0 ? 0 : 1, 0, cell));
      for (let i = 0; i < n; i++) { const a = ring[i], b = ring[(i + 1) % n]; if (z > 0) idx.push(ci, a, b); else idx.push(ci, b, a); }
    }
    for (let i = 0; i < n; i++) { // walls
      const a = pl[i], b = pl[(i + 1) % n];
      const ex = (b[0] - a[0]) * A0, ey = b[1] - a[1], L = Math.hypot(ex, ey) || 1, nn = [ey / L, -ex / L, 0];
      const i0 = push(a[0], a[1], 1, cell.c, nn, 2, 0, cell), i1 = push(b[0], b[1], 1, cell.c, nn, 2, 0, cell), i2 = push(b[0], b[1], -1, cell.c, nn, 2, 0, cell), i3 = push(a[0], a[1], -1, cell.c, nn, 2, 0, cell);
      idx.push(i0, i3, i2, i0, i2, i1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('aC', new THREE.Float32BufferAttribute(C, 2));
  g.setAttribute('aN', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('aF', new THREE.Float32BufferAttribute(F, 1));
  g.setAttribute('aE', new THREE.Float32BufferAttribute(E, 1));
  g.setAttribute('aR', new THREE.Float32BufferAttribute(Rn, 4));
  g.setAttribute('aT', new THREE.Float32BufferAttribute(T, 1));
  g.setIndex(idx);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
  return { g, count: cells.length };
}

const VS = `precision highp float; in vec3 position; in vec2 aC; in vec3 aN; in float aF,aE,aT; in vec4 aR;
uniform float p,uAsp,uThick; uniform vec2 uImp;
out vec2 vUv; out vec3 vN; out float vF,vE,vK; out vec3 vW;
vec3 rotA(vec3 v,vec3 k,float a){ float c=cos(a),s=sin(a); return v*c+cross(k,v)*s+k*dot(k,v)*(1.-c); }
void main(){
  vec2 C=(aC-.5)*2.*vec2(uAsp,1.); vec2 I=(uImp-.5)*2.*vec2(uAsp,1.);
  vec3 L=vec3((position.xy-aC)*2.*vec2(uAsp,1.),position.z*uThick*.5);
  float dur=.30+.12*aR.w; float k=clamp((p-aT)/dur,0.,1.);
  vec2 dir=normalize(C-I+vec2(1e-4)); float dist=length(C-I);
  vec3 ax=normalize(aR.xyz*2.-1.+vec3(0.,0.,.2)); float ang=(k*k*(2.2+3.8*aR.w)+k*.6)*(aR.x>.5?1.:-1.);
  vec3 Lr=rotA(L,ax,ang), Nr=rotA(aN,ax,ang);
  float pre=smoothstep(.02,.10,p)*(1.-smoothstep(0.,.3,k));
  vec3 Pw=vec3(C,0.)+Lr;
  Pw.xy+=dir*.006*pre*(1.+.5*aR.y)/(1.+dist);
  vec3 vel=vec3(dir*(.25+.55*aR.y)/(.6+dist)+vec2(0.,.35*aR.z),.55+.7*aR.z);
  Pw+=vel*k+vec3(0.,-2.4,-3.4)*k*k;
  vW=Pw; vN=Nr; vUv=position.xy; vF=aF; vE=aE; vK=k;
  const float D=2.4; float w=(D-Pw.z)/D;
  gl_Position=vec4(Pw.x/uAsp,Pw.y,-Pw.z*.08*w,w);
}`;
const FS = `precision highp float; precision highp sampler2D; in vec2 vUv; in vec3 vN; in float vF,vE,vK; in vec3 vW; out vec4 o;
uniform sampler2D tA,mA; uniform float p;
` + COLOR + NOISE + `
void main(){
  vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n;
  vec3 V=normalize(vec3(-vW.x*.15,-vW.y*.15,1.)); vec3 L=normalize(vec3(-.45,.62,.66));
  float fr=pow(1.-clamp(abs(dot(n,V)),0.,1.),3.); vec3 Hh=normalize(L+V); float sp=pow(max(dot(n,Hh),0.),70.);
  float live=ss(0.,.08,vK); float crack=ss(.025,.10,p);
  vec3 c; vec2 uv=clamp(vUv,0.,1.);
  if(vF<.5){ // front: the picture
    float e=vE/max(fwidth(vE),1e-5); float bev=1.-ss(0.,2.6,e); float bev2=1.-ss(0.,9.,e);
    vec2 sh=n.xy*.006*live+vec2(.0025)*bev2;
    c=vec3(toLin(clamp(texture(tA,uv-sh).rgb,0.,1.)).r,toLin(clamp(texture(tA,uv).rgb,0.,1.)).g,toLin(clamp(texture(tA,uv+sh).rgb,0.,1.)).b);
    if(bev2<=0.) c=toLin(clamp(texture(tA,uv).rgb,0.,1.));
    float lit=mix(1.,.72+.42*max(dot(n,L),0.),live); c*=lit;
    c+=vec3(.78,.92,1.15)*(bev*(.55*crack+.6*live)+bev2*.10*(crack+live));
    c+=vec3(1.)*sp*.9*live+vec3(.55,.75,1.)*fr*.5*live;
  } else if(vF<1.5){ // back: frosted ice showing the picture through
    vec3 t=textureLod(mA,uv,3.5).rgb; c=t*vec3(.55,.70,.86)*.75+vec3(.10,.16,.24)+vec3(.7,.85,1.)*fr*.6+sp*.6;
  } else { // walls: glass edge, refracting light
    float band=.5+.5*sin(vW.x*60.+vW.y*40.); vec3 t=textureLod(mA,uv,2.).rgb;
    c=t*.5+vec3(.48,.70,.95)*(.35+.9*fr)+vec3(.9,.6,1.)*.12*band+vec3(1.)*sp*1.2;
    c*=.6+.6*max(dot(n,L),0.);
  }
  float a=1.-ss(.80,1.,vK);
  o=vec4(c*a,a);
}`;

export const shatter = {
  dur: 2.4,
  create({ gfx }) {
    const mA = mipSlot(gfx, 0);
    const { g } = buildGeometry();
    const U = { tA: { value: null }, mA: { value: null }, p: { value: 0 }, uAsp: { value: 1 }, uThick: { value: 0.035 }, uImp: { value: new THREE.Vector2(...IMPACT) } };
    const mat = new THREE.RawShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: U, glslVersion: THREE.GLSL3, side: THREE.DoubleSide, depthTest: true, depthWrite: true, blending: THREE.NoBlending });
    const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false;
    const scene = new THREE.Scene(); scene.add(mesh); const cam = new THREE.Camera();
    const ms = gfx.target({ samples: 4, depth: true });
    const P = gfx.pass(COLOR + `uniform sampler2D tA,tB,tS; uniform float p;
      void main(){ vec4 s=texture(tS,vUv); vec2 px=1./uRes; float sh=0.,w=0.;
        for(int j=-2;j<=2;j++)for(int i=-2;i<=2;i++){ float k=exp(-float(i*i+j*j)/3.); sh+=texture(tS,vUv+vec2(float(i)*6.+14.,float(j)*6.+22.)*px).a*k; w+=k; } sh/=w;
        vec3 b=toLin(clamp(texture(tB,vUv).rgb,0.,1.)); b*=mix(.78,1.,ss(.15,.85,p)); b*=1.-.42*sh*(1.-s.a);
        vec3 c=b*(1.-s.a)+s.rgb; vec3 a=toLin(clamp(texture(tA,vUv).rgb,0.,1.)); c=mix(a,c,ss(0.,.025,p));
        o=vec4(toSrgb(c),1.); }`, { tA: null, tB: null, tS: ms.texture, p: 0 });
    return {
      render({ A, B, p, out }) {
        if (p <= 0) return gfx.copy(A, out);
        if (p >= 1) return gfx.copy(B, out);
        U.tA.value = A.texture; U.mA.value = mA.update(A); U.p.value = p; U.uAsp.value = gfx.aspect;
        gfx.draw(scene, cam, ms, { clear: true, color: 0x000000, alpha: 0 });
        P.u.tA.value = A.texture; P.u.tB.value = B.texture; P.u.tS.value = ms.texture; P.u.p.value = p; P.render(out);
      },
    };
  },
};
