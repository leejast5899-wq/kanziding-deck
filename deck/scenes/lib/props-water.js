// Polished props for the water scenes (river 八掌溪, paddy 池上): an origami paper boat with crease lines, its reflection
// and wake; a layered paper waterfall (cascade) with wet rocks, foam and mist; foam collars for river rocks; a paddy
// farm shed (工寮) with a corrugated tin roof; utility poles with sagging wires; semi-clear paddy water.
// Every object is a function of a params object (+ seed). Build-time randomness only (rng); per-frame = pure f(t).
import * as THREE from 'three';
import { rng } from '@engine/engine/util.js';
import { NOISE } from '@engine/engine/glsl.js';
import { P3 } from './kit.js';
import { PAPER_GLSL, V3, paperMat, card, merge, cloudCard } from './paper.js';
import { stoneGeo } from './paper-water.js';

const hex = (h) => V3(h);

// ================================================================ 1. the origami paper boat
// Folded from one ruled notebook page, after the classic 紙船: a flat bottom, sides that sheer up to two pointed prows
// (an end facet + two gusset facets meeting at the raised tip), the central "hat brim" flap folded down over each side
// as its own outer layer (the inverted triangle you see on every paper boat), and the tucked corner flaps inside.
// Each facet is flat-shaded; folds are drawn as thin valley creases, free edges as bright cut edges.
export const BOAT = {
  L: 1.02, lb: 0.44, lr: 0.58, bw: 0.25, tw: 0.43, H: 0.25, Hr: 0.33, Ht: 0.5,
  out: '#f1e2c2', out2: '#e2cda6', inn: '#ecdcbc', inn2: '#dcc59e', rule: '#7f9cc4', ruleK: 0.3, ruleGap: 0.045, margin: '#cf6f5f',
  crease: 0.55, trans: 0.5, water: '#2f6f78',
};
function facets() {
  const P = [], N = [], B = [], C = [], Y = [], tmp = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), cen = new THREE.Vector3();
  const tri = (a, b, c, m = [0, 0, 0], ref = [0, 0.18, 0]) => {
    e1.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); e2.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]); tmp.crossVectors(e1, e2).normalize();
    cen.set((a[0] + b[0] + c[0]) / 3 - ref[0], (a[1] + b[1] + c[1]) / 3 - ref[1], (a[2] + b[2] + c[2]) / 3 - ref[2]);
    if (tmp.dot(cen) < 0) { [b, c] = [c, b]; m = [m[0], m[2], m[1]]; tmp.negate(); }
    P.push(...a, ...b, ...c); for (let i = 0; i < 3; i++) { N.push(tmp.x, tmp.y, tmp.z); C.push(...m); Y.push(F.ly); } B.push(1, 0, 0, 0, 1, 0, 0, 0, 1);
  };
  const quad = (a, b, c, d, e = [0, 0, 0, 0], ref) => { tri(a, b, c, [e[1], 0, e[0]], ref); tri(a, c, d, [e[2], e[3], 0], ref); };
  const geo = () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    g.setAttribute('bary', new THREE.Float32BufferAttribute(B, 3)); g.setAttribute('cm', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('ly', new THREE.Float32BufferAttribute(Y, 1)); g.computeBoundingSphere(); return g; };
  const F = { tri, quad, geo, ly: 0 }; return F;
}
export function boatGeo(over = {}) {
  const p = { ...BOAT, ...over }, { L, lb, lr, bw, tw, H, Hr, Ht } = p, F = facets();
  F.quad([-bw, 0, -lb], [bw, 0, -lb], [bw, 0, lb], [-bw, 0, lb], [1, 1, 1, 1]);                         // bottom
  for (const sx of [-1, 1]) {
    const Bm = [sx * bw, 0, 0], Rm = [sx * tw, H, 0], Ra = [sx * tw * 0.97, Hr, -lr], Rb = [sx * tw * 0.97, Hr, lr];
    F.tri([sx * bw, 0, -lb], Bm, Ra, [1, 1, 1]); F.tri(Bm, [sx * bw, 0, lb], Rb, [1, 1, 1]);              // side wall, four facets
    F.tri(Bm, Rb, Rm, [2, 1, 1]); F.tri(Bm, Rm, Ra, [2, 1, 1]);
    // the brim flap: an outer layer (inverted triangle, creased down the middle) lying a hair off the wall
    F.ly = 1; const o = 0.008, out = (q, k = 1) => [q[0] + sx * o * k, q[1] + 0.002, q[2]], Bf = [sx * (bw + o * 1.5), 0.045, 0];
    F.tri(out(Ra), out(Rm), Bf, [1, 2, 2], [0, H, 0]); F.tri(out(Rm), out(Rb), Bf, [2, 1, 2], [0, H, 0]); F.ly = 0;
  }
  for (const sz of [-1, 1]) {
    const T = [0, Ht, sz * L];
    F.tri([-bw, 0, sz * lb], [bw, 0, sz * lb], T, [1, 1, 1]);                                            // end facet
    for (const sx of [-1, 1]) {                                                                           // gussets, split by a ridge crease
      const Bc = [sx * bw, 0, sz * lb], R = [sx * tw * 0.97, Hr, sz * lr], Mg = [sx * tw * 0.5, Hr + (Ht - Hr) * 0.5, sz * (lr + (L - lr) * 0.5)];
      F.tri(Bc, R, Mg, [2, 1, 1]); F.tri(Bc, Mg, T, [2, 1, 1]);
      // the tucked corner flap lying inside the prow (its own layer)
      const a = [sx * tw * 0.84, Hr * 0.88, sz * lr * 0.95], b = [sx * bw * 0.7, 0.02, sz * lb * 0.9], c = [sx * tw * 0.3, Hr + 0.02, sz * (lr + (L - lr) * 0.4)];
      F.ly = 1; F.tri(a, b, c, [2, 2, 1], [sx * 6, H, sz * 6]); F.ly = 0;
    }
  }
  return F.geo();
}
const BOAT_VERT = `${P3} in vec3 position,normal,bary,cm; in float ly; uniform mat4 modelMatrix,viewMatrix,projectionMatrix;
  out vec3 vW,vN,vL,vB,vM; out float vY; void main(){ vY=ly; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal); vL=position; vB=bary; vM=cm; gl_Position=projectionMatrix*viewMatrix*w; }`;
export function boatMat(W, over = {}, { refl = false } = {}) {
  const p = { ...BOAT, ...over };
  const u = { ...W.U, uO: { value: hex(p.out) }, uO2: { value: hex(p.out2) }, uI: { value: hex(p.inn) }, uI2: { value: hex(p.inn2) }, uRule: { value: hex(p.rule) }, uRuleK: { value: p.ruleK }, uGap: { value: p.ruleGap },
    uMarg: { value: hex(p.margin) }, uCr: { value: p.crease }, uTr: { value: p.trans }, uWat: { value: hex(p.water) }, uRefl: { value: refl ? 1 : 0 }, uOp: { value: 1 } };
  return new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: u, side: THREE.DoubleSide, transparent: refl, depthWrite: !refl,
    vertexShader: BOAT_VERT,
    fragmentShader: `${P3} in vec3 vW,vN,vL,vB,vM; in float vY; out vec4 o; ${NOISE} ${PAPER_GLSL}
      uniform vec3 uO,uO2,uI,uI2,uRule,uMarg,uWat; uniform float uRuleK,uGap,uCr,uTr,uRefl,uOp;
      void main(){ bool outside=gl_FrontFacing;
        vec2 gp=vL.xz*3.+vL.y*2.; float mo=vnoise(gp*1.4)*.6+vnoise(gp*4.3+3.)*.4;
        vec3 alb=outside?mix(uO,uO2,smoothstep(.25,.85,mo)):mix(uI,uI2,smoothstep(.2,.8,mo));
        alb*=1.+(fiber(gp*.6)-.5)*.18;
        float vn=abs(vnoise(gp*3.3+11.)-.5); alb*=1.-.07*(1.-smoothstep(.0,.035,vn)); float vn2=abs(vnoise(gp*7.1+4.)-.5); alb*=1.+.05*(1.-smoothstep(.0,.025,vn2));
        // the page it was folded from: faint ruled lines (and a red margin) wrapping round the outside
        if(outside){ float v=(vL.y+abs(vL.x)*.25)/uGap; float d=abs(fract(v)-.5); float l=1.-smoothstep(0.,fwidth(v)*1.2,.5-d); alb=mix(alb,uRule,l*uRuleK);
          float mg=abs(abs(vL.z)-.42)/max(fwidth(vL.z),1e-4); alb=mix(alb,uMarg,(1.-smoothstep(.6,1.6,mg))*.35*step(.03,vL.y)); }
        // folds: a soft valley shadow and a thin crease line; free edges: a bright cut edge
        float crease=0.,cut=0.,val=0.;
        for(int i=0;i<3;i++){ float b=vB[i]; float px=b/max(fwidth(b),1e-5);
          if(vM[i]>.5&&vM[i]<1.5){ crease=max(crease,1.-smoothstep(.6,1.9,px)); val=max(val,1.-smoothstep(0.,.18,b)); }
          if(vM[i]>1.5){ cut=max(cut,1.-smoothstep(.8,2.2,px)); if(vY>.5) val=max(val,0.); } }
        alb*=1.+.07*vY; alb*=1.-.16*val*uCr; alb=mix(alb,alb*.5,crease*uCr); alb=mix(alb,vec3(1.,.985,.95),cut*.85);
        vec3 N=normalize(vN); vec3 c=paperShade(alb,N,vW,uTr);
        float a=uOp;
        if(uRefl>.5){ c=mix(uWat*(uSkyC+uKeyC*.35),c,.55); a*=.5*(1.-smoothstep(.05,.5,vL.y)); }
        o=vec4(fogit(c,vW),a); }` });
}
// ripples around the hull (cut-paper rings travelling out), a foam meniscus at the waterline, a V wake when moving
export function wakeMat(W, { hw = 0.42, hl = 0.95, foam = '#eef8f4', shadow = '#1d4f58', rings = 3, speed = 0.22, spread = 1.5 } = {}) {
  const u = { ...W.U, uHW: { value: hw }, uHL: { value: hl }, uFoam: { value: hex(foam) }, uSh: { value: hex(shadow) }, uMove: { value: 0 }, uDir: { value: 1 }, uOp: { value: 1 }, uSp: { value: speed }, uSpread: { value: spread } };
  return new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: u, transparent: true, depthWrite: false,
    vertexShader: `${P3} in vec3 position; uniform mat4 modelMatrix,viewMatrix,projectionMatrix; out vec3 vW; out vec2 vQ; void main(){ vQ=position.xz; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `${P3} in vec3 vW; in vec2 vQ; out vec4 o; ${NOISE} ${PAPER_GLSL} uniform vec3 uFoam,uSh; uniform float uHW,uHL,uMove,uDir,uOp,uSp,uSpread;
      void main(){ vec2 q=vQ; float d=length(vec2(q.x/uHW,q.y/uHL));
        float wob=(vnoise(q*5.+vec2(0.,uT*.3))-.5)*.12+(vnoise(q*14.-uT*.2)-.5)*.04;
        float fa=0.,sa=0.;
        // the meniscus: a ragged foam band hugging the hull
        float dm=d+wob*.6; fa+=smoothstep(.96,.975,dm)*(1.-smoothstep(1.0,1.02,dm+wob))*.6;
        // rings
        for(int k=0;k<${rings};k++){ float ph=fract(uT*uSp+float(k)/${rings}.); float r=1.1+ph*uSpread; float x=dm-r;
          float life=(1.-ph)*smoothstep(0.,.08,ph);
          fa+=smoothstep(-.016,-.01,x)*(1.-smoothstep(-.003,.003,x))*life*.6;
          sa+=smoothstep(-.003,.003,x)*(1.-smoothstep(.015,.03,x))*life*.25; }
        // the V wake trailing behind the direction of motion
        if(uMove>0.){ float bh=-uDir*q.y-uHL*.85; if(bh>0.){ float arm=abs(q.x)-(uHW*.6+bh*.42); float fade=(1.-smoothstep(.0,2.6,bh))*uMove;
          float aw=.03+bh*.02; fa+=(1.-smoothstep(aw*.5,aw,abs(arm+wob*.3)))*fade*.85;
          float ch=fract(bh*3.2-uT*.9); fa+=step(abs(q.x),uHW*.6+bh*.42)*smoothstep(.8,.86,ch)*(1.-smoothstep(.9,.95,ch))*fade*.4; } }
        fa=clamp(fa,0.,1.); sa=clamp(sa,0.,1.)*(1.-fa);
        vec3 alb=uFoam*fa+uSh*sa; float a=(fa+sa)*uOp; if(a<.01) discard;
        vec3 c=paperShade(uFoam,vec3(0.,1.,0.),vW,0.); c=mix(uSh*(uSkyC+uKeyC*.3),c,fa/max(fa+sa,1e-4));
        o=vec4(fogit(c,vW),a); }` });
}
// boat = { group (add to scene), refl, wake, sync() } — call sync() after the group's matrixWorld is updated
export function origamiBoat(W, over = {}) {
  const geo = boatGeo(over), group = new THREE.Group(), hull = new THREE.Mesh(geo, boatMat(W, over)); group.add(hull);
  const refl = new THREE.Mesh(geo, boatMat(W, over, { refl: true })); refl.matrixAutoUpdate = false; refl.renderOrder = 2.5; refl.frustumCulled = false;
  const wg = new THREE.PlaneGeometry(4.2, 5.2, 1, 1); wg.rotateX(-Math.PI / 2);
  const wake = new THREE.Mesh(wg, wakeMat(W, { hw: (over.tw ?? BOAT.tw) + 0.02, hl: (over.L ?? BOAT.L) * 0.86 })); wake.renderOrder = 3; wake.frustumCulled = false;
  const MIR = new THREE.Matrix4().makeScale(1, -0.62, 1);
  return {
    group, refl, wake, hull,
    sync({ move = 0, dir = 1, y = 0.004, show = true } = {}) {
      refl.visible = wake.visible = show && group.visible; refl.matrix.multiplyMatrices(MIR, group.matrixWorld); refl.matrixWorldNeedsUpdate = true; refl.updateMatrixWorld(true);
      wake.position.set(group.position.x, y, group.position.z); wake.rotation.set(0, group.rotation.y, 0);
      wake.material.uniforms.uMove.value = move; wake.material.uniforms.uDir.value = dir;
    },
  };
}

// ================================================================ 2. the waterfall
// Layered ribbons of torn paper streaks scrolling down (back: dark glassy teal, slow; front: white, fast), wet dark rocks,
// foam puffs at the base and mist cards drifting up, cut-paper ripple rings on the plunge pool.
export const FALL = { dark: '#3f7680', mid: '#9cc6cc', white: '#f6fbf8', rock: '#36403f', rock2: '#4a5553', foam: '#f5faf7', mist: '#eef3f1' };
export function fallMat(W, { a = FALL.dark, b = FALL.mid, c = FALL.white, speed = 1.2, cols = 9, len = 3, white = 0.5, seed = 0, glassy = 0.25 } = {}) {
  const u = { ...W.U, uA: { value: hex(a) }, uB: { value: hex(b) }, uC: { value: hex(c) }, uSp: { value: speed }, uCols: { value: cols }, uLen: { value: len }, uWh: { value: white }, uSeed: { value: seed }, uGl: { value: glassy } };
  return new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: u, side: THREE.DoubleSide,
    vertexShader: `${P3} in vec3 position; in vec2 uv; uniform mat4 modelMatrix,viewMatrix,projectionMatrix; out vec3 vW; out vec2 vU; void main(){ vU=uv; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `${P3} in vec3 vW; in vec2 vU; out vec4 o; ${NOISE} ${PAPER_GLSL} uniform vec3 uA,uB,uC; uniform float uSp,uCols,uLen,uWh,uSeed,uGl;
      float h1(float x){ return fract(sin(x*91.7+uSeed*13.1)*43758.5); }
      void main(){ float x=vU.x,y=vU.y; float ci=floor(x*uCols), cx=fract(x*uCols);
        float sp=uSp*(.75+.5*h1(ci)); float v=(1.-y)*uLen*(.8+.4*h1(ci+3.))-uT*sp+h1(ci+7.)*9.;
        float n=vnoise(vec2(ci*1.71+uSeed,v))*.65+vnoise(vec2(x*31.+uSeed,v*2.6))*.35;
        n+=mix(-.25,.35,smoothstep(.85,.15,y))*uWh;                              // whiter as it falls
        float glass=smoothstep(1.-uGl,1.,y);                                      // the smooth lip at the top
        n=mix(n,.28+.1*vnoise(vec2(x*8.,y*3.)),glass);
        float tone=floor(clamp(n,0.,.999)*4.)/3.;
        vec3 alb=tone<.2?uA:tone<.5?mix(uA,uB,.6):tone<.8?uB:uC;
        alb*=1.-.22*(1.-smoothstep(0.,.1,cx))*(1.-glass);                         // the cut gap between strips
        alb*=1.+(fiber(vU*vec2(2.,6.))-.5)*.14;
        float e=min(x,1.-x); float tear=.03+.06*vnoise(vec2(y*14.,ci+uSeed)); if(e<tear) discard;
        if(y<.025+.05*vnoise(vec2(x*20.,uT*.8+uSeed))) discard;
        vec3 c=paperShade(alb,vec3(0.,0.,1.),vW,.55);
        o=vec4(fogit(c,vW),1.); }` });
}
// an angular slate rock: a jittered polyhedron whose shared corners move together (no cracks), flat-shaded facets
export function slabGeo(seed = 1, { detail = 0, flat = 0.75 } = {}) {
  const R = rng(seed), g = new THREE.IcosahedronGeometry(1, detail), p = g.getAttribute('position'), J = new Map();
  for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => Math.round(v * 1000)).join(',');
    if (!J.has(k)) J.set(k, [0.75 + R() * 0.4, 0.75 + R() * 0.4, 0.75 + R() * 0.4]); const j = J.get(k);
    p.setXYZ(i, p.getX(i) * j[0], Math.max(p.getY(i) * j[1] * flat, -0.45), p.getZ(i) * j[2]); }
  g.computeVertexNormals(); return g;
}
// a foam / mist puff: a lobed half-disc cut from tissue
export function puffGeo(seed = 1, { lobes = 3, depth = 0.02 } = {}) {
  const R = rng(seed), ph = R() * 6, pts = [];
  for (let i = 0; i <= 28; i++) { const a = Math.PI * i / 28, r = 0.5 * (1 + 0.22 * Math.abs(Math.sin(a * lobes + ph)) - 0.12 * Math.abs(Math.sin(a * 7 + ph * 2))); pts.push([Math.cos(a) * r * 1.2, Math.sin(a) * r]); }
  return card(pts, depth);
}
// a ribbon: width w, height h, lip = how far the top arcs forward, spread = extra width at the foot
export function ribbonGeo({ w = 2, h = 6, lip = 0.4, spread = 0.25, seg = 18 } = {}) {
  const g = new THREE.PlaneGeometry(w, h, 4, seg), p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) { const v = (p.getY(i) + h / 2) / h; p.setX(i, p.getX(i) * (1 + spread * Math.max(1 - v, 0) ** 1.5)); p.setZ(i, lip * Math.pow(Math.max(v - 0.78, 0) / 0.22, 2) - 0.12 * Math.sin(Math.PI * v)); p.setY(i, p.getY(i) + h / 2); }
  g.computeVertexNormals(); return g;
}
// tiers: [{ x, y (top), h, w, lip, layers }]; rocks: [{ p:[x,y,z], s:[sx,sy,sz] }]; base foam at each tier foot
export function cascade(W, { tiers = [{ x: 0, y: 8, h: 8, w: 2.6 }], rocks = [], banks = 1, seed = 5, foamN = 9, mistN = 6, poolR = 3, scale = 1 } = {}) {
  const G = new THREE.Group(), R = rng(seed), F = FALL;
  rocks = rocks.slice();
  // banks: wet slate stacked up both sides of every tier, a lip of rocks behind each top, boulders in the pool
  if (banks) tiers.forEach((t, ti) => { const z = t.z ?? 0, foot = t.y - t.h;
    for (const sx of [-1, 1]) { let y = foot - 0.2; while (y < t.y + 0.3) { const sz = t.w * (0.28 + R() * 0.22) * banks; rocks.push({ p: [t.x + sx * (t.w * 0.5 + sz * (0.55 + R() * 0.3)), y + sz * 0.4, z - 0.15 - R() * 0.4], s: [sz * (1 + R() * 0.4), sz * (0.9 + R() * 0.5), sz] }); y += sz * (0.75 + R() * 0.3); }
      const o = t.w * (0.9 + R() * 0.4); rocks.push({ p: [t.x + sx * o, foot + t.h * 0.25, z - 0.6], s: [t.w * 0.6, t.h * 0.45, t.w * 0.5] }); }
    for (let i = 0; i < 3; i++) rocks.push({ p: [t.x + (i - 1) * t.w * 0.38, t.y - 0.05, z - 0.35 - R() * 0.2], s: [t.w * 0.26, t.w * 0.16, t.w * 0.22] });
    if (ti === tiers.length - 1) for (let i = 0; i < 4; i++) { const sx = i % 2 ? 1 : -1; rocks.push({ p: [t.x + sx * t.w * (0.55 + R() * 0.5), foot - 0.05, z + 0.9 + R() * 1.2], s: [t.w * (0.16 + R() * 0.12), t.w * 0.14, t.w * 0.15] }); } });
  tiers.forEach((t, ti) => {
    const layers = t.layers ?? [
      { w: 1, z: 0, a: '#2f5f69', b: '#6fa3ab', c: '#cfe6e6', sp: 0.7, cols: 7, wh: 0.1 },
      { w: 0.8, z: 0.12, a: F.dark, b: F.mid, c: F.white, sp: 1.1, cols: 9, wh: 0.45 },
      { w: 0.46, z: 0.24, a: F.mid, b: '#dceef0', c: F.white, sp: 1.7, cols: 6, wh: 0.9 },
    ];
    layers.forEach((L, li) => { const m = new THREE.Mesh(ribbonGeo({ w: t.w * L.w, h: t.h, lip: (t.lip ?? 0.5) * (0.6 + li * 0.3), spread: 0.18 + li * 0.08 }), fallMat(W, { a: L.a, b: L.b, c: L.c, speed: L.sp * (t.speed ?? 1), cols: L.cols, len: t.h / 2.2, white: L.wh, seed: seed + ti * 7 + li }));
      m.position.set(t.x + (li - 1) * t.w * 0.04, t.y - t.h, (t.z ?? 0) + L.z); G.add(m); });
  });
  // wet rocks: dark slate with a cool rim (the sheen of wet stone)
  if (rocks.length) { const rm = paperMat(W, { color: F.rock, color2: F.rock2, trans: 0.02, inst: true, ic: true, mottle: 2.5, solid: true, rim: 0.55 });
    const im = new THREE.InstancedMesh(slabGeo(seed + 30), rm, rocks.length), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
    rocks.forEach((r, i) => { M.compose(new THREE.Vector3(...r.p), Q.setFromEuler(E.set(0, R() * 6.28, (R() - 0.5) * 0.3)), new THREE.Vector3(...r.s)); im.setMatrixAt(i, M); const k = [1, 0.86, 1.12, 0.78][i % 4]; im.setColorAt(i, new THREE.Color(k, k, k)); });
    im.frustumCulled = false; G.add(im); }
  // foam puffs and mist at the foot of each tier
  const foamM = paperMat(W, { color: F.foam, color2: '#dfecea', trans: 0.9, inst: true, mottle: 3 });
  const mistM = paperMat(W, { color: F.mist, color2: '#dde8e6', trans: 0.95, opacity: 0.55, inst: true, grain: 0.4 });
  const fg = puffGeo(seed + 3), mg = puffGeo(seed + 4, { lobes: 2 });
  const FD = [], MD = [];
  tiers.forEach((t, ti) => { const n = ti === tiers.length - 1 ? foamN : Math.ceil(foamN * 0.6);
    for (let i = 0; i < n; i++) { const u = (i + 0.5) / n - 0.5; FD.push({ x: t.x + u * t.w * 1.5 + (R() - 0.5) * 0.2 * t.w, y: t.y - t.h - 0.12 + R() * 0.1, z: (t.z ?? 0) + 0.25 + (i % 3) * 0.22 + R() * 0.15, s: t.w * (0.28 + R() * 0.22) * (1 - Math.abs(u) * 0.6), ph: R() * 6.28, sp: 0.8 + R() * 0.8, ry: (R() - 0.5) * 0.8 }); }
    if (ti === tiers.length - 1) for (let i = 0; i < mistN; i++) MD.push({ x: t.x + (R() - 0.5) * t.w * 1.8, y0: t.y - t.h, z: (t.z ?? 0) + 0.5 + R() * 1.0, s: t.w * (0.45 + R() * 0.45), ph: R(), sp: 0.05 + R() * 0.04 }); });
  const foam = new THREE.InstancedMesh(fg, foamM, FD.length), mist = new THREE.InstancedMesh(mg, mistM, MD.length); foam.frustumCulled = mist.frustumCulled = false; mist.renderOrder = 4;
  G.add(foam, mist);
  // plunge pool rings
  const last = tiers[tiers.length - 1];
  const pg = new THREE.PlaneGeometry(poolR * 2.6, poolR * 2.6); pg.rotateX(-Math.PI / 2);
  const pool = new THREE.Mesh(pg, wakeMat(W, { hw: last.w * 0.55, hl: last.w * 0.35, rings: 4, speed: 0.3, spread: 3.2, foam: '#e9f5f2' })); pool.position.set(last.x, last.y - last.h + 0.03, (last.z ?? 0) + 0.6); pool.renderOrder = 3; G.add(pool);
  G.scale.setScalar(scale);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();
  return {
    group: G,
    update(t) {
      FD.forEach((d, i) => { const b = Math.sin(t * d.sp * 2.2 + d.ph); P.set(d.x + Math.sin(t * 0.7 + d.ph) * 0.04, d.y + 0.03 * b, d.z); S.set(d.s * (1 + 0.08 * b), d.s * (0.8 + 0.18 * Math.sin(t * d.sp * 1.7 + d.ph * 2)), 1); M.compose(P, Q.setFromEuler(E.set(0, d.ry, 0)), S); foam.setMatrixAt(i, M); });
      MD.forEach((d, i) => { const k = (t * d.sp + d.ph) % 1; P.set(d.x + k * 0.6, d.y0 + k * last.h * 0.5, d.z + k * 0.8); const sc = d.s * (0.7 + k * 0.8); S.set(sc, sc * 0.7, 1); M.compose(P, Q.identity(), S); mist.setMatrixAt(i, M); });
      foam.instanceMatrix.needsUpdate = true; mist.instanceMatrix.needsUpdate = true;
      mist.material.uniforms.uOp.value = 0.32;
    },
  };
}

// ================================================================ 3. foam collars round rocks standing in a current
// list: [{ x, z, rx, rz, tail }] (rx/rz = rock radius at the waterline; tail = length of the downstream streak, flow +z)
export function foamCollars(W, list, { y = 0.012, foam = '#f2faf7', shadow = '#235a62', flow = 1 } = {}) {
  const g = new THREE.RingGeometry(0.5, 2.2, 48, 1); g.rotateX(-Math.PI / 2);
  const u = { ...W.U, uFoam: { value: hex(foam) }, uSh: { value: hex(shadow) }, uFlow: { value: flow } };
  const m = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: u, transparent: true, depthWrite: false,
    vertexShader: `${P3} in vec3 position; in mat4 instanceMatrix; uniform mat4 modelMatrix,viewMatrix,projectionMatrix; out vec3 vW; out vec2 vQ; out float vS;
      void main(){ vQ=position.xz; vec3 p=position; if(p.z>0.) p.z*=1.; mat4 M=modelMatrix*instanceMatrix; vS=M[3].x*1.7+M[3].z*.9; vec4 w=M*vec4(p,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `${P3} in vec3 vW; in vec2 vQ; in float vS; out vec4 o; ${NOISE} ${PAPER_GLSL} uniform vec3 uFoam,uSh; uniform float uFlow;
      void main(){ vec2 q=vQ; float r=length(q); float an=atan(q.y,q.x);
        float down=smoothstep(-.2,1.,q.y/max(r,1e-3));                          // 1 on the downstream side
        float n=vnoise(vec2(an*2.2+vS,uT*.7+vS))*.7+vnoise(vec2(an*6.+vS,uT*1.3))*.3;
        float outer=.78+.1*n+.2*down;                                         // lobed collar, longer downstream
        float brk=step(.32,vnoise(vec2(an*2.6+vS*2.,uT*.5+vS))); float fa=step(r,outer)*smoothstep(.5,.56,r)*brk;
        float inner=step(r,.93+.12*n);                                          // a brighter inner ring
        // downstream streaks: torn strips peeling off with the current
        float ln=q.x*4.5+vS; float lane=fract(ln); float st=vnoise(vec2(floor(ln)*3.1,q.y*.9-uT*1.4*uFlow)); float tail=step(.72,lane)*step(.5,st)*down*(1.-smoothstep(outer,outer+1.2,r))*step(abs(q.x),1.0);
        fa=max(fa,tail*.8);
        float sa=(1.-fa)*step(r,outer+.05)*smoothstep(.5,.56,r)*.22;
        float a=max(fa*(.6+.2*inner),sa); if(a<.01) discard;
        vec3 c=paperShade(uFoam,vec3(0.,1.,0.),vW,0.); c=mix(uSh*(uSkyC+uKeyC*.3),c,step(.5,fa+.0001)*1.);
        o=vec4(fogit(c,vW),a); }` });
  const im = new THREE.InstancedMesh(g, m, list.length), M = new THREE.Matrix4(), Q = new THREE.Quaternion();
  list.forEach((d, i) => { M.compose(new THREE.Vector3(d.x, y, d.z), Q, new THREE.Vector3(d.rx, 1, d.rz * (d.tail ?? 1))); im.setMatrixAt(i, M); });
  im.frustumCulled = false; im.renderOrder = 3; return im;
}

// ================================================================ 4. the paddy farm shed (工寮)
// plank walls in two tones, four posts, an open front, a single-pitch corrugated tin roof with rust patches and a
// ridge flashing, a straw hat (斗笠) on a nail, a hoe leaning, a bucket, sacks, on a packed-earth platform.
export const SHED = { w: 2.3, d: 1.7, hf: 1.55, hb: 1.55, pitch: 0.5, plank: 0.16, wood: '#7c6248', wood2: '#94775a', dark: '#5d4936', tin: '#a7afb1', rust: '#9a6446', earth: '#8a7354', straw: '#d8b978' };
export function farmShed(W, over = {}, seed = 3) {
  const p = { ...SHED, ...over }, R = rng(seed), G = new THREE.Group();
  const woodA = paperMat(W, { color: p.wood, color2: p.wood2, trans: 0.05, mottle: 5, solid: true, grain: 1.6 });
  const woodB = paperMat(W, { color: p.dark, color2: p.wood, trans: 0.05, mottle: 5, solid: true, grain: 1.6 });
  const box = (w, h, d, x, y, z, m, ry = 0, rz = 0) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.rotation.set(0, ry, rz); G.add(b); return b; };
  const { w, d, hf, hb, plank } = p, hy = (z) => hb + (hf - hb) * ((z + d / 2) / d);   // wall height along depth (front = +z)
  box(w + 0.7, 0.16, d + 0.8, 0, 0.08, 0.1, paperMat(W, { color: p.earth, color2: '#9b8460', trans: 0, mottle: 2, solid: true }));     // earth platform
  // posts
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => { const z = sz * d / 2; box(0.1, hy(z), 0.1, sx * w / 2, 0.16 + hy(z) / 2, z, woodB); });
  // back wall: vertical planks; side walls: horizontal boards; front: open, with a low half-wall on the left
  const nb = Math.round(w / plank); for (let i = 0; i < nb; i++) { const x = -w / 2 + (i + 0.5) * w / nb, hh = hb - 0.02 + (R() - 0.5) * 0.06; box(w / nb - 0.012, hh, 0.035, x, 0.16 + hh / 2, -d / 2 + 0.03, i % 3 === 1 ? woodB : woodA, 0, (R() - 0.5) * 0.02); }
  for (const sx of [-1, 1]) { let y = 0.2; let k = 0; while (y < hb - 0.05) { const hh = 0.15 + R() * 0.04; box(0.035, hh - 0.012, d - 0.06, sx * (w / 2 - 0.02), 0.16 + y + hh / 2, 0, k++ % 2 ? woodB : woodA, 0, (R() - 0.5) * 0.02); y += hh; } }
  for (let i = 0; i < 3; i++) box(w * 0.42, 0.13, 0.035, -w * 0.29, 0.26 + i * 0.15, d / 2 - 0.02, i % 2 ? woodA : woodB);
  box(w - 0.1, 0.008, d - 0.1, 0, 0.17, 0, paperMat(W, { color: '#3a2e24', trans: 0, solid: true }));       // dark floor inside
  box(w + 0.02, 0.1, 0.06, 0, 0.16 + hf - 0.05, d / 2, woodB);                                                   // front beam
  // corrugated tin gable roof: two sheets with ridges running down the slope, rust blooming in patches, a ridge cap
  const tin = paperMat(W, { color: p.tin, color2: p.rust, trans: 0.05, mottle: 0.9, solid: true, rim: 0.2 });
  const pa = p.pitch, hr = d / 2 + 0.32, rw = w + 0.5, eave = 0.16 + hb, ridgeY = eave + (d / 2) * Math.tan(pa) + 0.03, rl = hr / Math.cos(pa);
  for (const sz of [-1, 1]) { const rg = new THREE.PlaneGeometry(rw, rl, 72, 2), pp = rg.getAttribute('position');
    for (let i = 0; i < pp.count; i++) pp.setZ(i, Math.sin(pp.getX(i) / rw * Math.PI * 2 * 18) * 0.022); rg.computeVertexNormals(); rg.rotateX(-Math.PI / 2);
    const roof = new THREE.Mesh(rg, tin); roof.rotation.x = sz * pa; roof.position.set(0, ridgeY - (hr / 2) * Math.tan(pa), sz * hr / 2); G.add(roof); }
  box(rw + 0.04, 0.05, 0.16, 0, ridgeY + 0.025, 0, paperMat(W, { color: '#7d8584', color2: p.rust, trans: 0, solid: true, mottle: 3 }));
  const gab = card([[-d / 2, 0], [d / 2, 0], [0, (d / 2) * Math.tan(pa)]], 0.03); gab.rotateY(Math.PI / 2);
  for (const sx of [-1, 1]) { const g = new THREE.Mesh(gab, woodB); g.position.set(sx * (w / 2 - 0.02), eave, 0); G.add(g); }
  // props: hoe, bucket, sacks, straw hat
  const stick = paperMat(W, { color: '#b89466', color2: '#a07c50', trans: 0.05, solid: true });
  const hoe = new THREE.Group(); { const h1 = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.3, 6), stick); h1.position.y = 0.65; hoe.add(h1); const bl = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.2, 0.015), paperMat(W, { color: '#6a6e70', color2: p.rust, solid: true, mottle: 4 })); bl.position.set(0.06, 1.26, 0); bl.rotation.z = 0.2; hoe.add(bl); }
  hoe.position.set(w / 2 + 0.12, 0.16, d / 2 - 0.1); hoe.rotation.set(-0.1, 0.3, -0.22); G.add(hoe);
  const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.26, 14, 1, true), paperMat(W, { color: '#4c7da0', color2: '#3d6888', trans: 0.1, solid: true })); bucket.position.set(w * 0.18, 0.3, d / 2 + 0.25); G.add(bucket);
  const sackM = paperMat(W, { color: '#cdbb92', color2: '#b9a479', trans: 0.1, solid: true, mottle: 3 });
  [[0.35, 0.3, -0.3], [0.62, 0.3, -0.25], [0.48, 0.5, -0.3]].forEach(([x, y, z], i) => { const s = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), sackM); s.scale.set(1.1, 0.75, 0.8); s.position.set(x, y, z); s.rotation.y = i; G.add(s); });
  const hat = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.12, 18, 1, true), paperMat(W, { color: p.straw, color2: '#c7a463', trans: 0.3, solid: true, mottle: 6 })); hat.rotation.x = Math.PI / 2 - 0.15; hat.position.set(w * 0.3, 1.1, d / 2 - 0.01); G.add(hat);
  return G;
}

// ================================================================ 5. utility poles with sagging wires
export function poleLine(W, pts, { h = 6.2, sag = 0.45, wires = 3, color = '#9c9a92', wire = '#2a2b2e' } = {}) {
  const G = new THREE.Group(), parts = [], wp = [];
  pts.forEach(([x, z], i) => {
    const c = new THREE.CylinderGeometry(0.07, 0.11, h, 7); c.translate(x, h / 2, z); parts.push(c);
    const yaw = i < pts.length - 1 ? Math.atan2(pts[i + 1][0] - x, pts[i + 1][1] - z) : Math.atan2(x - pts[i - 1][0], z - pts[i - 1][1]);
    const arm = new THREE.BoxGeometry(1.5, 0.08, 0.08); arm.rotateY(yaw + Math.PI / 2); arm.translate(x, h - 0.35, z); parts.push(arm);
    for (let k = 0; k < wires; k++) { const o = (k - (wires - 1) / 2) * 0.6; const ins = new THREE.CylinderGeometry(0.035, 0.045, 0.14, 6); const ix = x + Math.cos(yaw) * o, iz = z - Math.sin(yaw) * o; ins.translate(ix, h - 0.24, iz); parts.push(ins); }
  });
  G.add(new THREE.Mesh(merge(parts), paperMat(W, { color, color2: '#b2afa5', trans: 0.02, mottle: 2, solid: true })));
  const segs = [];
  for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < wires; k++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], yaw = Math.atan2(x1 - x0, z1 - z0), o = (k - (wires - 1) / 2) * 0.6, ox = Math.cos(yaw) * o, oz = -Math.sin(yaw) * o;
    const N = 14; for (let j = 0; j < N; j++) { const a = j / N, b = (j + 1) / N, ya = h - 0.18 - sag * 4 * a * (1 - a), yb = h - 0.18 - sag * 4 * b * (1 - b);
      const A = new THREE.Vector3(x0 + (x1 - x0) * a + ox, ya, z0 + (z1 - z0) * a + oz), B = new THREE.Vector3(x0 + (x1 - x0) * b + ox, yb, z0 + (z1 - z0) * b + oz);
      const c = new THREE.CylinderGeometry(0.012, 0.012, A.distanceTo(B), 3); c.translate(0, A.distanceTo(B) / 2, 0); c.applyMatrix4(new THREE.Matrix4().lookAt(A, B, new THREE.Vector3(0, 1, 0)).multiply(new THREE.Matrix4().makeRotationX(-Math.PI / 2))); c.translate(A.x, A.y, A.z); segs.push(c); } }
  G.add(new THREE.Mesh(merge(segs), paperMat(W, { color: wire, trans: 0, solid: true })));
  return G;
}

// ================================================================ 6. paddy water: semi-clear stepped paper water over dark mud, so mirrored
// rice and sky read as reflections. Same look as paper.js water() plus a dawn sky reflection and alpha.
export function paddyWater(W, { size = [420, 420], color = '#8ea6c2', color2 = '#ffd09a', depth = '#566e88', sky = '#f2c69c', flow = [0.06, 0.02], y = 0.02, alpha = 0.72 } = {}) {
  const geo = new THREE.PlaneGeometry(size[0], size[1], 1, 1); geo.rotateX(-Math.PI / 2); geo.translate(0, y, 0);
  const u = { ...W.U, uA: { value: hex(color) }, uB: { value: hex(color2) }, uD: { value: hex(depth) }, uSkyR: { value: hex(sky) }, uFlow: { value: new THREE.Vector2(...flow) }, uAl: { value: alpha } };
  const m = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: u, transparent: true, depthWrite: false,
    vertexShader: `${P3} in vec3 position; uniform mat4 modelMatrix,viewMatrix,projectionMatrix; out vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `${P3} in vec3 vW; out vec4 o; ${NOISE} ${PAPER_GLSL} uniform vec3 uA,uB,uD,uSkyR; uniform vec2 uFlow; uniform float uAl;
      void main(){ vec2 p=vW.xz; vec2 f=p-uFlow*uT;
        float r=vnoise(f*vec2(.35,1.4))*.7+vnoise(f*vec2(.9,3.))*.3;
        float strip=floor(r*5.)/5.; vec3 alb=mix(uD,uA,strip); alb=mix(alb,uB,smoothstep(.78,.82,r)*.8);
        float r2=vnoise((f+vec2(.0,.06))*vec2(.35,1.4))*.7+vnoise((f+vec2(.0,.06))*vec2(.9,3.))*.3; float sh=step(floor(r2*5.),floor(r*5.)-.5);
        alb*=1.-.08*sh;                                                           // the layer above casts a hairline shadow
        alb*=1.+(fiber(p*.6)-.5)*.12;
        vec3 V=normalize(uCam-vW); vec3 R=reflect(-V,vec3(0.,1.,0.)); float sp=pow(max(dot(R,uKeyDir),0.),60.)*smoothstep(.6,.9,vnoise(f*2.));
        float fr=pow(1.-max(V.y,0.),3.);
        vec3 c=paperShade(alb,vec3(0.,1.,0.),vW,0.)+uKeyC*sp*.6; c=mix(c,uSkyR,fr*.35);
        o=vec4(fogit(c,vW),clamp(uAl+fr*.25,0.,1.)); }` });
  const mesh = new THREE.Mesh(geo, m); mesh.renderOrder = 2; return mesh;
}
