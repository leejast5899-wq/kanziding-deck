// Helpers shared by the water scenes (paddy 池上稻田, river 八掌溪): 小白鷺 flock, clear layered river water,
// lined paper sheets with per-instance glow, rice tufts, reeds, river stones, a cut-paper Taiwan outline.
// Build-time only randomness (rng); every per-frame call is a pure function of its arguments.
import * as THREE from 'three';
import { rng, lin } from '@engine/engine/util.js';
import { NOISE } from '@engine/engine/glsl.js';
import { P3 } from './kit.js';
import { PAPER_GLSL, V3, paperMat, card, merge } from './paper.js';

// ---------------------------------------------------------------- 小白鷺 (little egret): white paper body, hinged wings, black legs
export function egretGeos() {
  const prof = [[-0.27, 0.02], [-0.12, 0.08], [0.04, 0.09], [0.1, 0.12], [0.1, 0.22], [0.15, 0.28], [0.2, 0.28], [0.34, 0.262], [0.2, 0.25], [0.15, 0.22], [0.15, 0.12], [0.13, 0.03], [0.0, -0.04], [-0.16, -0.03]];
  const body = card(prof, 0.04);
  // two plumes on the back (breeding egret), a touch of craft
  const wingPts = [[0.1, 0], [0.04, 0.2], [-0.06, 0.42], [-0.2, 0.46], [-0.18, 0.2], [-0.14, 0]];
  const wl = card(wingPts, 0.006); wl.rotateX(Math.PI / 2);            // span toward +z
  const wr = wl.clone(); wr.scale(1, 1, -1);
  const legs = merge([0.03, -0.03].map((z) => { const c = new THREE.CylinderGeometry(0.008, 0.008, 0.32, 4); c.translate(0, -0.16, z); return c; }));
  return { body, wl, wr, legs };
}
export function flock(W, n, { white = '#f6f3ea', leg = '#23242a', seed = 3 } = {}) {
  const g = egretGeos();
  const wm = paperMat(W, { color: white, color2: '#e7e2d4', trans: 0.75, inst: true, mottle: 3 });
  const lm = paperMat(W, { color: leg, trans: 0, inst: true });
  const mk = (geo, m) => { const x = new THREE.InstancedMesh(geo, m, n); x.frustumCulled = false; return x; };
  const body = mk(g.body, wm), wl = mk(g.wl, wm), wr = mk(g.wr, wm), legs = mk(g.legs, lm);
  const group = new THREE.Group(); group.add(body, wl, wr, legs);
  const B = new THREE.Matrix4(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), EU = new THREE.Euler(), S = new THREE.Vector3(), P = new THREE.Vector3(), H = new THREE.Matrix4(), R = new THREE.Matrix4(), Z = new THREE.Matrix4(), SM = new THREE.Matrix4();
  Z.makeScale(0, 0, 0);
  return {
    group,
    // p:[x,y,z] yaw (rad, 0 = facing +x) pitch, s scale (0 hides), flap angle (rad), fly 0..1 (wings spread / legs trail)
    set(i, p, { yaw = 0, pitch = 0, s = 1, flap = 0, fly = 0 } = {}) {
      if (s <= 0) { body.setMatrixAt(i, Z); wl.setMatrixAt(i, Z); wr.setMatrixAt(i, Z); legs.setMatrixAt(i, Z); return; }
      P.set(p[0], p[1], p[2]); Q.setFromEuler(EU.set(0, yaw, pitch, 'YZX')); S.setScalar(s); B.compose(P, Q, S); body.setMatrixAt(i, B);
      const span = 0.14 + 0.86 * fly;
      H.makeTranslation(0.02, 0.08, 0.02); R.makeRotationX(-flap * fly - 0.15 * (1 - fly)); SM.makeScale(1, 1, span); M.multiplyMatrices(B, H).multiply(R).multiply(SM); wl.setMatrixAt(i, M);
      H.makeTranslation(0.02, 0.08, -0.02); R.makeRotationX(flap * fly + 0.15 * (1 - fly)); M.multiplyMatrices(B, H).multiply(R).multiply(SM); wr.setMatrixAt(i, M);
      H.makeTranslation(-0.02, -0.02, 0); R.makeRotationZ(-1.35 * fly); M.multiplyMatrices(B, H).multiply(R); legs.setMatrixAt(i, M);
    },
    commit() { body.instanceMatrix.needsUpdate = wl.instanceMatrix.needsUpdate = wr.instanceMatrix.needsUpdate = legs.instanceMatrix.needsUpdate = true; },
  };
}

// ---------------------------------------------------------------- clear river water: translucent stacked strips of tissue paper
export function clearWater(W, { size = [20, 60], color = '#3f8f9a', color2 = '#d8f2ee', depth = '#1f5a6a', flow = [0, 0.5], y = 0, alpha = 0.55, center = [0, 0] } = {}) {
  const geo = new THREE.PlaneGeometry(size[0], size[1], 1, 1); geo.rotateX(-Math.PI / 2); geo.translate(center[0], y, center[1]);
  const u = { ...W.U, uA: { value: V3(color) }, uB: { value: V3(color2) }, uD: { value: V3(depth) }, uFlow: { value: new THREE.Vector2(...flow) }, uAl: { value: alpha } };
  const m = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: u, transparent: true, depthWrite: false,
    vertexShader: `${P3} in vec3 position; uniform mat4 modelMatrix,viewMatrix,projectionMatrix; out vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `${P3} in vec3 vW; out vec4 o; ${NOISE} ${PAPER_GLSL} uniform vec3 uA,uB,uD; uniform vec2 uFlow; uniform float uAl;
      void main(){ vec2 p=vW.xz; vec2 f=p-uFlow*uT;
        float r=vnoise(f*vec2(1.3,.32))*.68+vnoise(f*vec2(3.2,.8)+5.)*.32;
        float strip=floor(r*5.)/5.; vec3 alb=mix(uD,uA,strip);
        // layered paper: each lighter layer casts a hairline shadow on the one below and shows a pale cut edge
        vec2 fo=f+vec2(.03,.09); float ro=vnoise(fo*vec2(1.3,.32))*.68+vnoise(fo*vec2(3.2,.8)+5.)*.32;
        float so=floor(ro*5.)/5.; alb*=1.-.1*step(strip+.1,so); alb=mix(alb,uB,.12*step(so+.1,strip));
        float r2=vnoise(f*vec2(7.,.55)+9.); float hi=smoothstep(.8,.84,r2)*smoothstep(.5,.75,r); alb=mix(alb,uB,hi*.75);
        alb*=1.+(fiber(p*.6)-.5)*.12;
        vec3 V=normalize(uCam-vW); vec3 N=vec3(0.,1.,0.); vec3 R=reflect(-V,N);
        float sp=pow(max(dot(R,uKeyDir),0.),80.)*smoothstep(.55,.85,vnoise(f*vec2(4.,1.5)));
        vec3 c=paperShade(alb,N,vW,0.)+uKeyC*sp*.9;
        float fr=pow(1.-max(V.y,0.),4.);
        float a=clamp(uAl+hi*.35+fr*.5,0.,1.);
        o=vec4(fogit(c,vW),a); }` });
  const mesh = new THREE.Mesh(geo, m); mesh.renderOrder = 2; return mesh;
}

// ---------------------------------------------------------------- lined paper sheets (instanced), with handwriting rows and a per-instance glow
// instanceColor = paper tint; attribute iG (vec4) = glow rgb * k. Use sheets(W, n) → { mesh, set(i, matrix|null, tint, glow) }
export function sheets(W, n, { w = 0.5, d = 0.36, t = 0.006, ink = '#33405a' } = {}) {
  const geo = new THREE.BoxGeometry(w, t, d); const G = new Float32Array(n * 4); const ga = new THREE.InstancedBufferAttribute(G, 4); geo.setAttribute('iG', ga);
  const u = { ...W.U, uInk: { value: V3(ink) } };
  const mat = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: u, side: THREE.DoubleSide,
    vertexShader: `${P3} in vec3 position,normal; in vec2 uv; in mat4 instanceMatrix; in vec3 instanceColor; in vec4 iG;
      uniform mat4 modelMatrix,viewMatrix,projectionMatrix; out vec3 vW,vN,vNL,vC; out vec2 vUv; out vec4 vG;
      void main(){ mat4 M=modelMatrix*instanceMatrix; vec4 w=M*vec4(position,1.); vW=w.xyz; vN=normalize(mat3(M)*normal); vNL=normal; vUv=uv; vC=instanceColor; vG=iG; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `${P3} in vec3 vW,vN,vNL,vC; in vec2 vUv; in vec4 vG; out vec4 o; ${NOISE} ${PAPER_GLSL} uniform vec3 uInk;
      void main(){ vec3 alb=vC*(1.+(fiber(vUv*2.)-.5)*.14);
        if(abs(vNL.y)>.5){ float row=vUv.y*9.; float fr=fract(row); float id=floor(row);
          float inRow=smoothstep(.38,.46,fr)*(1.-smoothstep(.56,.64,fr));
          float len=.55+.4*fract(sin(id*12.9898+vC.r*7.)*437.58); float x=(vUv.x-.1)/.8;
          float word=step(.3,vnoise(vec2(vUv.x*38.,id*3.1)));
          float ink=inRow*step(0.,x)*step(x,len)*word*step(.5,id)*step(id,7.5);
          alb=mix(alb,uInk,ink*.75); }
        else alb=mix(alb,vec3(.96,.93,.86),.6);
        vec3 c=paperShade(alb,normalize(vN),vW,.35)+vG.rgb*(.7+.3*fiber(vUv*3.));
        o=vec4(fogit(c,vW),1.); }` });
  const mesh = new THREE.InstancedMesh(geo, mat, n); mesh.frustumCulled = false;
  const Z = new THREE.Matrix4().makeScale(0, 0, 0), C = new THREE.Color();
  for (let i = 0; i < n; i++) { mesh.setMatrixAt(i, Z); mesh.setColorAt(i, C.setRGB(1, 1, 1)); }
  return {
    mesh,
    set(i, m, tint = null, glow = null) { mesh.setMatrixAt(i, m || Z); if (tint) mesh.setColorAt(i, tint); const k = i * 4; if (glow) { G[k] = glow[0]; G[k + 1] = glow[1]; G[k + 2] = glow[2]; } else G[k] = G[k + 1] = G[k + 2] = 0; },
    commit() { mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; ga.needsUpdate = true; },
  };
}
export const linC = (h, k = 1) => new THREE.Color(...lin(h)).multiplyScalar(k);

// ---------------------------------------------------------------- vegetation & stones
// a rice seedling tuft: 3–4 thin blades fanning out
export function riceTuft({ h = 0.3, seed = 9 } = {}) {
  const R = rng(seed), parts = [];
  for (let i = 0; i < 4; i++) { const hh = h * (0.7 + R() * 0.4), w = 0.014; const b = card([[-w, 0], [w, 0], [w * 0.3 + hh * 0.18, hh], [hh * 0.16, hh * 1.02]], 0.002); b.rotateZ((R() - 0.5) * 0.7); b.rotateY(R() * Math.PI); parts.push(b); }
  return merge(parts);
}
// reed / 甜根子草 blades (blade geometry) and the plume on top (plume geometry) — share instance matrices
export function reedGeos({ h = 1.6, seed = 4 } = {}) {
  const R = rng(seed), blades = [];
  for (let i = 0; i < 5; i++) { const hh = h * (0.55 + R() * 0.35), w = 0.025; const b = card([[-w, 0], [w, 0], [hh * 0.22, hh], [hh * 0.2 - 0.01, hh]], 0.003); b.rotateZ((R() - 0.5) * 0.5); b.rotateY(R() * Math.PI); blades.push(b); }
  const stem = new THREE.CylinderGeometry(0.008, 0.01, h, 4); stem.translate(0, h / 2, 0); blades.push(stem);
  const pl = []; for (let i = 0; i < 3; i++) { const p = card([[0, 0], [0.05, 0.12], [0.03, 0.32], [-0.02, 0.42], [-0.05, 0.2]], 0.004); p.rotateY(i * 1.05); p.rotateZ(-0.25); p.translate(0.02, h - 0.02, 0); pl.push(p); }
  return { blades: merge(blades), plume: merge(pl) };
}
// a river stone: a flattened, faceted pebble
export function stoneGeo(seed = 1, detail = 1) {
  const R = rng(seed), g = new THREE.IcosahedronGeometry(1, detail), p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) { const k = 0.82 + R() * 0.3; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.55, p.getZ(i) * k); }
  g.computeVertexNormals(); return g;
}

// ---------------------------------------------------------------- Taiwan outline (lon, lat) → local map units (height ≈ 0.85)
const TW = [[121.52, 25.3], [121.75, 25.15], [122.0, 25.0], [121.83, 24.75], [121.85, 24.55], [121.62, 24.0], [121.48, 23.5], [121.3, 23.0], [121.15, 22.72], [120.9, 22.35], [120.85, 21.9], [120.72, 21.94], [120.62, 22.3], [120.28, 22.58], [120.15, 22.95], [120.07, 23.15], [120.12, 23.4], [120.2, 23.7], [120.4, 24.05], [120.55, 24.3], [120.9, 24.85], [121.05, 25.05], [121.4, 25.18]];
export const twXY = (lon, lat, k = 1) => [(lon - 120.95) * 0.25 * 0.917 * k, (lat - 23.6) * 0.25 * k];
export const taiwanPts = (k = 1) => TW.map(([a, b]) => twXY(a, b, k));
