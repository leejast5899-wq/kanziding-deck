// Helpers shared by the 太魯閣 (gorge) and 宜蘭 (houses) scenes — built on lib/paper.js.
//   marbleMat  striped marble paper (stacked torn strata, banded by world position) — 太魯閣 cliffs & boulders
//   crag       a tall jagged cliff slab card (base x 0..w, y −below..h)
//   pool       additive light pool on the ground (soft disc + bright rim) — "reach"
//   streak     additive flat ripple streak (lantern reflections on paddy water)
//   keyGeo     a paper key (ring + shaft + teeth), along +x
//   plaque     a paper plaque with in-world text (faces +z)
//   swallowGeo / flock   instanced paper swallows looping (pure function of time)
//   riceTuft   a clump of rice seedling blades
//   hut        a lantern-lit paper workshop (floor, bamboo posts, glowing tissue walls, gabled roof)
import * as THREE from 'three';
import { rng } from '@engine/engine/util.js';
import { NOISE } from '@engine/engine/glsl.js';
import { P3 } from './kit.js';
import { V3, PAPER_GLSL, card, merge, paperMat } from './paper.js';
import { gableRoof, bracketGeo, lantern } from './props-taroko.js';

// ---------------------------------------------------------------- marble paper
export function marbleMat(W, { c = ['#ebe6dc', '#c9c2b6', '#a29b92', '#676870'], freq = 0.95, slant = 0.45, warp = 1.4, trans = 0.05, edge = '#f1ead8', inst = false } = {}) {
  const u = { ...W.U, uC0: { value: V3(c[0]) }, uC1: { value: V3(c[1]) }, uC2: { value: V3(c[2]) }, uC3: { value: V3(c[3]) }, uEdge: { value: V3(edge) },
    uFreq: { value: freq }, uSlant: { value: slant }, uWarp: { value: warp }, uTrans: { value: trans } };
  return new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: u, side: THREE.DoubleSide,
    vertexShader: `${P3} in vec3 position,normal; ${inst ? 'in mat4 instanceMatrix;' : ''} uniform mat4 modelMatrix,viewMatrix,projectionMatrix; out vec3 vW,vN,vNL;
      void main(){ mat4 M=modelMatrix${inst ? '*instanceMatrix' : ''}; vec4 w=M*vec4(position,1.); vW=w.xyz; vN=normalize(mat3(M)*normal); vNL=normal; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `${P3} in vec3 vW,vN,vNL; out vec4 o; ${NOISE} ${PAPER_GLSL} uniform vec3 uC0,uC1,uC2,uC3,uEdge; uniform float uFreq,uSlant,uWarp,uTrans;
      void main(){ float isEdge=1.-smoothstep(.35,.6,abs(vNL.z));
        vec2 q=vec2(vW.x*.7+vW.z*.8, vW.y);
        float fold=uWarp*(vnoise(q*.07)*2.-1.)+1.7*sin(q.x*.14+vnoise(q*.05)*3.);         // folded strata
        float h=(q.y+q.x*uSlant)*uFreq + fold + .55*(vnoise(q*.3+3.)-.5);
        float id=floor(h), f=fract(h);
        float r=fract(sin(id*12.9898+4.1)*43758.5453);
        vec3 alb = r<.38?uC0: r<.64?uC1: r<.87?uC2:uC3;
        alb=mix(alb,uC0*1.05,smoothstep(.86,.92,f)*(1.-smoothstep(.95,1.,f))*.75);
        alb*=1.-.22*(1.-smoothstep(.0,.05,f));
        alb*=1.-.09*smoothstep(.55,1.,sin(h*25.+vnoise(q*.9)*5.));                    // fine laminations inside a band
        float cx=q.x*.33+.6*vnoise(vec2(q.y*.15,3.))+.12*vnoise(vec2(q.y*.9,9.));        // joints: jagged near-vertical cracks
        float fd=min(fract(cx),1.-fract(cx));
        float crack=(1.-smoothstep(.0,.012,fd))*smoothstep(.45,.7,vnoise(vec2(floor(cx)*3.1,q.y*.12)));
        float vn=abs(vnoise(vec2(q.x*.5+q.y*.4,q.y*.5-q.x*.3)*1.1+2.)-.5);                  // hairline veins across the bands
        alb=mix(alb,uC3*.8,(1.-smoothstep(0.,.01,vn))*.45);
        alb=mix(alb,uC3*.5,crack*.8);
        alb*=1.-.12*smoothstep(.55,.8,vnoise(vec2(q.x*1.4,q.y*.06)+4.))*(1.-smoothstep(2.,12.,q.y));   // damp drip stains low on the face
        alb*=1.+(fiber(q*.35)-.5)*.18;
        alb=mix(alb,uEdge,isEdge*.85);
        vec3 c=paperShade(alb,normalize(vN),vW,uTrans*(1.-isEdge));
        o=vec4(fogit(c,vW),1.); }`,
  });
}

// a tall jagged cliff slab: base from x=0..w at y=-below, ragged sides, ragged top around y≈h
export function crag({ w = 10, h = 20, seed = 1, jag = 0.8, below = 4, depth = 0.35, step = 1.3, lean = 0 } = {}) {
  const R = rng(seed), pts = [[0, -below]];
  const ny = Math.max(3, Math.round(h / step)), nx = Math.max(3, Math.round(w / step));
  for (let i = 1; i <= ny; i++) { const y = h * (i - R() * 0.45) / ny; pts.push([(R() - 0.35) * jag * 1.4 + lean * y / h, y]); }
  for (let i = 1; i < nx; i++) { const x = w * i / nx + lean; pts.push([x, h * (0.8 + 0.2 * R()) + (R() - 0.5) * jag]); }
  for (let i = ny; i >= 1; i--) { const y = h * (i - R() * 0.45) / ny; pts.push([w + (R() - 0.65) * jag * 1.4 + lean * y / h, y]); }
  pts.push([w, -below]);
  return card(pts, depth);
}

// ---------------------------------------------------------------- light
const QUAD_V = `${P3} in vec3 position; in vec2 uv; uniform mat4 modelMatrix,viewMatrix,projectionMatrix; out vec2 vU; out vec3 vW; void main(){ vU=uv; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
export function pool(color = '#7fd8ff', k = 1.6) {
  const g = new THREE.PlaneGeometry(2, 2); g.rotateX(-Math.PI / 2);
  const m = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uC: { value: V3(color, k) }, uA: { value: 0 } },
    vertexShader: QUAD_V,
    fragmentShader: `${P3} in vec2 vU; in vec3 vW; out vec4 o; uniform vec3 uC; uniform float uA; void main(){ float d=length(vU-.5)*2.; float a=(.3*pow(max(1.-d,0.),.6)+.85*smoothstep(.88,.97,d)*(1.-smoothstep(.97,1.,d)))*uA; o=vec4(uC,a); }` });
  const mesh = new THREE.Mesh(g, m); mesh.renderOrder = 3; mesh.frustumCulled = false;
  return { mesh, set(a) { m.uniforms.uA.value = a; mesh.visible = a > 0.002; } };
}
export function streak(W, color = '#ffb866', k = 1.2) {
  const g = new THREE.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2);
  const m = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uC: { value: V3(color, k) }, uA: { value: 1 }, uT: W.U.uT },
    vertexShader: QUAD_V,
    fragmentShader: `${P3} in vec2 vU; in vec3 vW; out vec4 o; uniform vec3 uC; uniform float uA,uT; void main(){ float x=(vU.x-.5)*2.; float w=.35+.65*vU.y;
      float rip=step(.45,fract(vW.z*3.1+sin(vW.x*5.+uT*1.3)*.25+uT*.15)); float a=exp(-x*x*6./(w*w))*rip*vU.y*uA; o=vec4(uC,a); }` });
  const mesh = new THREE.Mesh(g, m); mesh.renderOrder = 2; return { mesh, mat: m };
}

// ---------------------------------------------------------------- objects
export function keyGeo() {
  const ring = new THREE.TorusGeometry(0.085, 0.024, 6, 18);
  const sh = new THREE.BoxGeometry(0.34, 0.036, 0.03); sh.translate(0.27, 0, 0);
  const t1 = new THREE.BoxGeometry(0.035, 0.07, 0.03); t1.translate(0.39, -0.05, 0);
  const t2 = new THREE.BoxGeometry(0.035, 0.05, 0.03); t2.translate(0.33, -0.04, 0);
  return merge([ring, sh, t1, t2]);
}
export function plaque(ctx, W, label, { w = 0.6, h = 0.26, color = '#a8262a', color2 = null, ink = '#ffe7b0', size = 64, scale = 0.0034, gold = 1, gain = 1.2, emit = null, emitK = 0, font = 'serif' } = {}) {
  const g = new THREE.Group();
  const mat = paperMat(W, { color, color2: color2 || color, trans: 0.35, gold, emit, emitK });
  g.add(new THREE.Mesh(card([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]], 0.014), mat));
  const t = ctx.text(label, { size, weight: 700, font, color: ink, align: 'center', valign: 'middle', shadow: 0 });
  const tg = t.in3D(scale, { gain }); tg.position.z = 0.012; g.add(tg); t.show(1, { style: 'fade', by: 'line', stagger: 0 });
  return { group: g, text: t, mat };
}
// swallow silhouette, top view, nose +x, lying in the XZ plane
export function swallowGeo() {
  const p = [[0.14, 0], [0.06, 0.035], [0.02, 0.26], [-0.045, 0.24], [-0.03, 0.04], [-0.1, 0.03], [-0.21, 0.08], [-0.13, 0], [-0.21, -0.08], [-0.1, -0.03], [-0.03, -0.04], [-0.045, -0.24], [0.02, -0.26], [0.06, -0.035]];
  const g = card(p, 0.006); g.rotateX(-Math.PI / 2); return g;
}
// instanced birds circling; fn(i,R) → { c:[x,y,z], r:radius, ry, h, sp, ph, s }
export function flock(W, n, seed, fn, { color = '#1c2230', color2 = '#2b3450', geo = swallowGeo() } = {}) {
  const mat = paperMat(W, { color, color2, trans: 0.3, inst: true, mottle: 3 });
  const mesh = new THREE.InstancedMesh(geo, mat, n); mesh.frustumCulled = false;
  const R = rng(seed), D = []; for (let i = 0; i < n; i++) D.push(fn(i, R));
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), EU = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();
  return { mesh, update(t) {
    for (let i = 0; i < n; i++) { const d = D[i], a = t * d.sp + d.ph;
      P.set(d.c[0] + Math.cos(a) * d.r, d.c[1] + Math.sin(a * 1.7 + d.ph) * d.h, d.c[2] + Math.sin(a) * d.r * d.ry);
      const dx = -Math.sin(a) * d.sp, dz = Math.cos(a) * d.r * d.ry * d.sp / Math.max(d.r, 1e-3);
      EU.set(0, Math.atan2(-dz, dx), -0.5 * Math.sign(d.sp)); Q.setFromEuler(EU);
      const fl = 0.55 + 0.45 * Math.abs(Math.sin(t * 11 + d.ph * 3)); S.set(d.s, d.s, d.s * fl); M.compose(P, Q, S); mesh.setMatrixAt(i, M); }
    mesh.instanceMatrix.needsUpdate = true; } };
}
export function riceTuft({ seed = 9, n = 6, h = 0.42 } = {}) {
  const R = rng(seed), parts = [];
  for (let i = 0; i < n; i++) { const hh = h * (0.7 + R() * 0.4), w = 0.018; const b = card([[-w, 0], [w, 0], [w * 0.3, hh * 0.7], [0.05 * (R() - 0.5), hh]], 0.003); b.rotateZ((R() - 0.5) * 0.7); b.rotateY(R() * Math.PI); parts.push(b); }
  return merge(parts);
}

// a lantern-lit paper workshop, open at the front (+z) unless `front` is given ('window' → round window).
// Built like the reference sheet: stone footings and stilts under a planked floor that runs out into a porch with steps,
// dark posts with curved brackets and a lintel, wainscot boards under glowing shoji walls with a kumiko grid,
// a cut-strip tile roof with barrel rolls, swallow-tail ridge, fascia and rafter ends, and two ribbed eave lanterns.
export const HUT = { porch: 0.55, post: 0.11, wains: 0.42, rail: 0.36 };
export function hut(W, { w = 3.4, d = 2.6, h = 2.2, fl = 0.4, glow = '#ffb15a', glowK = 0.7, wall = '#ecd6ab', roof = '#3b3d44', roof2 = '#4e5058', front = null, winR = 0.62, winY = 1.25, seed = 1, rails = true } = {}) {
  const G = new THREE.Group(), P = HUT;
  const wood = paperMat(W, { color: '#5e4128', color2: '#74513a', trans: 0.05, mottle: 3, solid: true });
  const woodD = paperMat(W, { color: '#3e2a1a', color2: '#4e3522', trans: 0.02, mottle: 3, solid: true });
  const cane = paperMat(W, { color: '#c9a46a', color2: '#a9824c', trans: 0.1, grain: 1.4, solid: true });
  const stoneM = paperMat(W, { color: '#6d6962', color2: '#827d74', trans: 0, mottle: 4, solid: true });
  const shoji = paperMat(W, { color: wall, color2: '#dcc193', trans: 0.85, emit: glow, emitK: glowK, mottle: 2.5 });
  const D2 = d / 2 + P.porch;                                       // floor runs out to a porch
  // footings, stilts, floor with plank seams
  const st = [], stl = [];
  for (const x of [-w / 2, 0, w / 2]) for (const z of [-d / 2, d / 2, D2 - 0.08]) { st.push(new THREE.BoxGeometry(0.24, 0.12, 0.24).translate(x, 0.06, z)); stl.push(new THREE.BoxGeometry(0.09, fl - 0.12, 0.09).translate(x, 0.12 + (fl - 0.12) / 2, z)); }
  G.add(new THREE.Mesh(merge(st), stoneM));
  const fw = [new THREE.BoxGeometry(w + 0.24, 0.08, d / 2 + D2 + 0.1).translate(0, fl - 0.04, (D2 - d / 2) / 2), ...stl];
  // two steps up to the porch
  for (let i = 0; i < 2; i++) fw.push(new THREE.BoxGeometry(1.0, 0.05, 0.26).translate(0, fl * (i + 1) / 3 - 0.025, D2 + 0.18 + (1 - i) * 0.24));
  for (let i = 0; i < 2; i++) for (const sx of [-1, 1]) fw.push(new THREE.BoxGeometry(0.05, fl * (i + 1) / 3, 0.05).translate(sx * 0.46, fl * (i + 1) / 6, D2 + 0.18 + (1 - i) * 0.24));
  G.add(new THREE.Mesh(merge(fw), wood));
  const seams = []; for (let x = -w / 2 + 0.2; x < w / 2; x += 0.2) seams.push(new THREE.BoxGeometry(0.012, 0.004, d / 2 + D2).translate(x, fl + 0.002, (D2 - d / 2) / 2));
  G.add(new THREE.Mesh(merge(seams), woodD));
  // posts (corners + porch) with brackets, lintels
  const pst = [], brk = [];
  const postAt = (x, z, hh) => pst.push(new THREE.BoxGeometry(P.post, hh, P.post).translate(x, fl + hh / 2, z));
  for (const [x, z] of [[-w / 2, d / 2], [w / 2, d / 2], [-w / 2, -d / 2], [w / 2, -d / 2]]) postAt(x, z, h);
  for (const x of [-w / 2, w / 2]) postAt(x, D2 - 0.06, h);
  pst.push(new THREE.BoxGeometry(w + P.post, 0.14, 0.12).translate(0, fl + h - 0.07, D2 - 0.06), new THREE.BoxGeometry(w + P.post, 0.1, 0.1).translate(0, fl + h - 0.05, d / 2), new THREE.BoxGeometry(w + P.post, 0.1, 0.1).translate(0, fl + h - 0.05, -d / 2));
  for (const sx of [-1, 1]) pst.push(new THREE.BoxGeometry(0.1, 0.1, D2 + d / 2).translate(sx * w / 2, fl + h - 0.05, (D2 - d / 2) / 2));
  for (const sx of [-1, 1]) { const b = bracketGeo(0.36, 0.05); b.scale(-sx, 1, 1); b.translate(sx * (w / 2 - P.post / 2), fl + h - 0.14, D2 - 0.06); brk.push(b); }
  for (const sx of [-1, 1]) for (const z of [D2 - 0.06, d / 2]) { const b = bracketGeo(0.26, 0.05); b.rotateY(z > d / 2 ? -Math.PI / 2 : Math.PI / 2); b.translate(sx * w / 2, fl + h - 0.1, z); brk.push(b); }
  G.add(new THREE.Mesh(merge(pst), woodD)); G.add(new THREE.Mesh(merge(brk), wood));
  // porch railings (gap for the steps)
  if (rails) { const rl = [];
    for (const sx of [-1, 1]) { const x0 = sx * w / 2, x1 = sx * 0.55; rl.push(new THREE.BoxGeometry(Math.abs(x1 - x0), 0.04, 0.05).translate((x0 + x1) / 2, fl + P.rail, D2 - 0.06), new THREE.BoxGeometry(Math.abs(x1 - x0), 0.03, 0.04).translate((x0 + x1) / 2, fl + 0.1, D2 - 0.06));
      rl.push(new THREE.BoxGeometry(0.07, P.rail + 0.06, 0.07).translate(x1, fl + (P.rail + 0.06) / 2, D2 - 0.06));
      for (let x = Math.min(x0, x1) + 0.12; x < Math.max(x0, x1) - 0.06; x += 0.12) rl.push(new THREE.BoxGeometry(0.022, P.rail - 0.1, 0.022).translate(x, fl + 0.1 + (P.rail - 0.1) / 2, D2 - 0.06)); }
    G.add(new THREE.Mesh(merge(rl), cane)); }
  // walls: wainscot boards below, glowing shoji above with a kumiko grid
  const rect = (a, b) => [[-a / 2, 0], [a / 2, 0], [a / 2, b], [-a / 2, b]];
  const hs = h - P.wains;
  const back = new THREE.Mesh(card(rect(w, hs), 0.02), shoji); back.position.set(0, fl + P.wains, -d / 2); G.add(back);
  for (const sx of [-1, 1]) { const sd = new THREE.Mesh(card(rect(d, hs), 0.02), shoji); sd.rotation.y = Math.PI / 2; sd.position.set(sx * w / 2, fl + P.wains, 0); G.add(sd); }
  const wn = [new THREE.BoxGeometry(w, P.wains, 0.05).translate(0, fl + P.wains / 2, -d / 2)];
  for (const sx of [-1, 1]) wn.push(new THREE.BoxGeometry(0.05, P.wains, d).translate(sx * w / 2, fl + P.wains / 2, 0));
  const wb = []; for (let x = -w / 2 + 0.16; x < w / 2; x += 0.16) wb.push(new THREE.BoxGeometry(0.01, P.wains - 0.04, 0.012).translate(x, fl + P.wains / 2, -d / 2 + 0.03));
  G.add(new THREE.Mesh(merge(wn), wood)); G.add(new THREE.Mesh(merge(wb), woodD));
  const lat = [], nV = Math.round(w / 0.34), nH = 5;
  for (let i = 1; i < nV; i++) lat.push(new THREE.BoxGeometry(0.022, hs, 0.03).translate(-w / 2 + i * w / nV, fl + P.wains + hs / 2, -d / 2 + 0.03));
  for (let j = 0; j <= nH; j++) lat.push(new THREE.BoxGeometry(w, j === 0 ? 0.05 : 0.022, 0.03).translate(0, fl + P.wains + j * hs / nH, -d / 2 + 0.03));
  for (const sx of [-1, 1]) { const nS = Math.round(d / 0.34);
    for (let i = 1; i < nS; i++) lat.push(new THREE.BoxGeometry(0.03, hs, 0.022).translate(sx * (w / 2 - 0.03), fl + P.wains + hs / 2, -d / 2 + i * d / nS));
    for (let j = 0; j <= nH; j++) lat.push(new THREE.BoxGeometry(0.03, j === 0 ? 0.05 : 0.022, d).translate(sx * (w / 2 - 0.03), fl + P.wains + j * hs / nH, 0)); }
  if (front === 'window') {
    const sh = new THREE.Shape(rect(w, h).map(([x, y]) => new THREE.Vector2(x, y))); const hole = new THREE.Path(); hole.absarc(0, winY, winR, 0, Math.PI * 2, true); sh.holes.push(hole);
    const fwm = new THREE.Mesh(card(sh, 0.02), shoji); fwm.position.set(0, fl, d / 2); G.add(fwm);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(winR, 0.045, 6, 40), paperMat(W, { color: '#7a5434', color2: '#5e4128', solid: true })); ring.position.set(0, fl + winY, d / 2 + 0.02); G.add(ring);
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(winR + 0.09, 0.018, 5, 40), cane); ring2.position.set(0, fl + winY, d / 2 + 0.025); G.add(ring2);
    for (const sx of [-1, 1]) for (let i = 1; i < 3; i++) lat.push(new THREE.BoxGeometry(0.025, h, 0.03).translate(sx * (w / 2 - i * 0.42), fl + h / 2, d / 2 + 0.02));
    for (let j = 1; j < 5; j++) for (const sx of [-1, 1]) lat.push(new THREE.BoxGeometry(0.84, 0.022, 0.03).translate(sx * (w / 2 - 0.42), fl + j * h / 5, d / 2 + 0.02));
  }
  G.add(new THREE.Mesh(merge(lat), cane));
  // the roof
  const rf = gableRoof(W, { w, d: d + P.porch, eaveY: fl + h, seed, pitch: 0.5, over: 0.38, side: 0.42, rows: 10, tile: 0.19, tileC: roof, tileC2: roof2 });
  rf.position.z = P.porch / 2; G.add(rf);
  const gable = new THREE.Shape([new THREE.Vector2(-(d + P.porch) / 2, 0), new THREE.Vector2((d + P.porch) / 2, 0), new THREE.Vector2(0, ((d + P.porch) / 2) * Math.tan(0.5))]);
  for (const sx of [-1, 1]) { const gm = new THREE.Mesh(card(gable, 0.02), shoji); gm.rotation.y = Math.PI / 2; gm.position.set(sx * w / 2, fl + h, P.porch / 2); G.add(gm); }
  // two ribbed eave lanterns
  const lans = [-1, 1].map((sx) => { const L = lantern(W, { r: 0.13, h: 0.3, cord: 0.32, k: 1.5 }); L.group.position.set(sx * (w / 2 + 0.12), fl + h - 0.36, D2 + 0.12); G.add(L.group); return L; });
  return { group: G, shoji, wood, cane, lans, lanMat: lans[0].mat, roof: rf, porch: D2, setGlow(k) { shoji.uniforms.uEmit.value.copy(V3(glow, k)); } };
}
