// Finely made paper props for the 太魯閣 (gorge) and 宜蘭 (houses) scenes — built on lib/paper.js.
// Every prop is a function with a params object and seeded variation (rng(seed)); motion is a pure function of t.
//   waterfall  長春祠-style ribbon fall: layered tissue streaks scrolling down a ragged cut ribbon, foam crests,
//              rising mist cards, splash rings on the pool                       → { group, update(t) }
//   lantern    a ribbed red paper lantern with gold caps, cord and tassel          → { group, mat, set(k) }
//   roofSlope  one slope of a cut-strip tile roof (scalloped rows + barrel rolls + tile-end discs) → geometries
//   gableRoof  a two-slope tile roof with swallow-tail ridge, bargeboards, fascia, rafter ends   → Group
//   bracketGeo a curved 雀替 post bracket card
//   pavilion   a 長春祠-like shrine pavilion on a marble terrace                     → { group, glow }
//   farmhouse  a 宜蘭 red-brick 三合院 at night with lit windows                     → { group, win }
//   fernTuft   a fan of cut fern fronds (geometry, for scatter)
import * as THREE from 'three';
import { rng } from '@engine/engine/util.js';
import { NOISE } from '@engine/engine/glsl.js';
import { P3 } from './kit.js';
import { V3, PAPER_GLSL, card, merge, paperMat, cloudCard } from './paper.js';

const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const rect = (a, b) => [[-a / 2, 0], [a / 2, 0], [a / 2, b], [-a / 2, b]];
const box = (w, h, d, x = 0, y = 0, z = 0) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return g; };

// ---------------------------------------------------------------- waterfall
export const FALL = { h: 12, w: 0.9, flare: 0.9, ledges: [0.42, 0.74], kick: 0.32, speed: 1.0, segs: 48,
  c0: '#6aa7a8', c1: '#dcf5ef', c2: '#fbfdf8', emitK: 0.6, foam: 6, mist: 3, rings: 3, foamC: '#f6f3ea' };
export function waterfall(W, { seed = 1, ...over } = {}) {
  const P = { ...FALL, ...over }, R = rng(seed), ph = R() * 10, G = new THREE.Group();
  // the ribbon: hugs the cliff, kicks outward after each ledge, widens toward the foot
  const pos = [], uv = [], idx = [];
  for (let j = 0; j <= P.segs; j++) {
    const t = j / P.segs, y = P.h * (1 - t); let z = 0.05; for (const l of P.ledges) z += P.kick * sm(l, l + 0.1, t);
    const x = 0.1 * Math.sin(t * 5 + ph) * P.h / 12, hw = P.w * 0.5 * (1 + P.flare * t * t);
    pos.push(x - hw, y, z, x + hw, y, z); uv.push(0, t * P.h, 1, t * P.h);
    if (j < P.segs) { const a = j * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
  const u = { ...W.U, uC0: { value: V3(P.c0) }, uC1: { value: V3(P.c1) }, uC2: { value: V3(P.c2) }, uSpd: { value: P.speed }, uSeed: { value: seed * 1.0 }, uEK: { value: P.emitK }, uH: { value: P.h } };
  const mat = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: u, side: THREE.DoubleSide,
    vertexShader: `${P3} in vec3 position,normal; in vec2 uv; uniform mat4 modelMatrix,viewMatrix,projectionMatrix; out vec3 vW,vN; out vec2 vU;
      void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal); vU=uv; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `${P3} in vec3 vW,vN; in vec2 vU; out vec4 o; ${NOISE} ${PAPER_GLSL} uniform vec3 uC0,uC1,uC2; uniform float uSpd,uSeed,uEK,uH;
      float hh(float n){ return fract(sin(n*91.73+uSeed*17.1)*43758.5453); }
      void main(){ float u=vU.x, v=vU.y, t=v/uH;
        float st=floor(v*3.);                                                    // torn edge in short steps
        float hw=.5-.03-.09*hh(st)-.05*hh(st+40.)*step(.5,fract(v*3.))-.12*(1.-smoothstep(0.,.06,t));
        float e=abs(u-.5); if(e>hw) discard;
        vec3 alb=uC0*(.8+.35*t);                                                 // back sheet: shadowed turquoise-grey
        float N1=5., c=floor(u*N1), fu=fract(u*N1), r=hh(c+3.);                   // layer 1: long pale tissue strips, tapered ends
        float du=.6+.3*hh(c+11.), s=fract(v*.085-uT*uSpd*(.32+.2*r)+r*9.), q=s/du;
        float tw=.46*pow(max(sin(3.1416*clamp(q,0.,1.)),0.),.35);
        float on=step(s,du)*step(abs(fu-.5),tw);
        float sh=(1.-on)*step(abs(fu-.5),tw+.06)*step(s,du+.02);                  // the strip's cut edge shades the sheet below
        alb*=1.-.3*sh; alb=mix(alb,uC1,on);
        float N2=11., c2=floor(u*N2+.37), fu2=fract(u*N2+.37), r2=hh(c2+50.);     // layer 2: narrow white strips, faster
        float d2=.35+.35*hh(c2+70.), s2=fract(v*.12-uT*uSpd*(.55+.35*r2)+r2*5.), q2=s2/d2;
        float tw2=.36*pow(max(sin(3.1416*clamp(q2,0.,1.)),0.),.4);
        float on2=step(s2,d2)*step(abs(fu2-.5),tw2);
        float sh2=(1.-on2)*step(abs(fu2-.5),tw2+.08)*step(s2,d2+.015);
        alb*=1.-.22*sh2; alb=mix(alb,uC2,on2);
        alb=mix(alb,uC2,smoothstep(hw-.06,hw,e)*.55);                            // aerated fringe
        alb=mix(alb,uC2,smoothstep(.8,.97,t)*.85);                               // foamy foot
        alb*=1.+(fiber(vec2(u*2.,v*.3))-.5)*.14;
        vec3 col=paperShade(alb,normalize(vN),vW,.6)+alb*uEK;
        o=vec4(fogit(col,vW),1.); }` });
  const rib = new THREE.Mesh(geo, mat); G.add(rib);
  const zf = 0.05 + P.kick * P.ledges.length, wf = P.w * 0.5 * (1 + P.flare);
  // ledge rocks where the water strikes (it bursts white over them)
  const foamM = paperMat(W, { color: P.foamC, color2: '#ffffff', trans: 0.4, emit: '#ffffff', emitK: 0.22, mottle: 4 });
  const bursts = [];
  P.ledges.forEach((l, i) => { const y = P.h * (1 - l), hw = P.w * 0.5 * (1 + P.flare * l * l);
    const b = new THREE.Mesh(cloudCard({ w: hw * 1.9, h: 0.2, seed: seed * 7 + i }), foamM); b.position.set(0.1 * Math.sin(l * 5 + ph) * P.h / 12, y - 0.18, 0.1 + P.kick * (i + 0.6)); G.add(b); bursts.push(b); });
  // foam crests at the foot: a ring of curling white cut cards
  const foam = [];
  for (let i = 0; i < P.foam; i++) { const a = (i / P.foam) * Math.PI * 1.1 - Math.PI * 0.05 + (R() - 0.5) * 0.3, rr = wf * (0.45 + R() * 0.45);
    const f = new THREE.Mesh(cloudCard({ w: wf * (0.9 + R() * 0.7), h: 0.26 + R() * 0.22, seed: seed * 13 + i }), foamM);
    f.position.set(Math.cos(a) * rr * 1.2, -0.04, zf + Math.sin(a) * rr * 0.7); f.rotation.y = -a + Math.PI / 2 + (R() - 0.5) * 0.5; G.add(f); foam.push({ f, ph: R() * 6.28, s: 0.8 + R() * 0.5 }); }
  // mist cards drifting up and fading
  const mist = [];
  for (let i = 0; i < P.mist; i++) { const m = mistMat(W);
    const c = new THREE.Mesh(new THREE.PlaneGeometry(wf * 4 + R() * 1.5, 1.6 + R() * 0.8), m); c.position.set((R() - 0.5) * wf, 0, zf + 0.4 + R() * 0.6); G.add(c); mist.push({ c, m, ph: i / P.mist, x: c.position.x }); }
  // splash rings on the pool
  const rings = [];
  for (let i = 0; i < P.rings; i++) { const m = paperMat(W, { color: '#eef7f2', trans: 0.6, opacity: 0.6, grain: 0.4 });
    const r = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 28, 1), m); r.rotation.x = -Math.PI / 2; r.position.set(0, 0.03, zf + 0.3); G.add(r); rings.push({ r, m, ph: i / P.rings }); }
  return { group: G, mat, params: P,
    update(t) {
      foam.forEach(({ f, ph, s }) => { f.scale.set(s, s * (0.82 + 0.22 * Math.sin(t * 3.6 + ph)), s); });
      bursts.forEach((b, i) => { b.scale.set(1 + 0.08 * Math.sin(t * 5 + i), 0.85 + 0.25 * Math.abs(Math.sin(t * 4.2 + i * 2)), 1); });
      mist.forEach(({ c, m, ph, x }) => { const k = (t * 0.09 + ph) % 1; c.position.y = 0.2 + k * 2.6; c.position.x = x + Math.sin(t * 0.3 + ph * 6) * 0.3; c.scale.setScalar(0.7 + k * 0.7); m.uniforms.uOp.value = 0.5 * Math.sin(k * Math.PI); });
      rings.forEach(({ r, m, ph }) => { const k = (t * 0.45 + ph) % 1, s = wf * (0.9 + k * 2.2); r.scale.set(s, s * 0.8, 1); m.uniforms.uOp.value = 0.55 * (1 - k); });
    } };
}

// a soft spray card: white, fogged, alpha falling off to the edges (seed-free noise breaks its outline)
export function mistMat(W, color = '#f6f4ee') {
  return new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...W.U, uC: { value: V3(color) }, uOp: { value: 0.4 } },
    vertexShader: `${P3} in vec3 position; in vec2 uv; uniform mat4 modelMatrix,viewMatrix,projectionMatrix; out vec2 vU; out vec3 vW; void main(){ vU=uv; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `${P3} in vec2 vU; in vec3 vW; out vec4 o; ${NOISE} ${PAPER_GLSL} uniform vec3 uC; uniform float uOp;
      void main(){ vec2 d=(vU-.5)*2.; float n=vnoise(vU*vec2(5.,3.)+vW.xy*.3+uT*.1); float a=pow(max(1.-dot(d,d)*(.8+.5*n),0.),1.6)*uOp;
        vec3 c=uC*(uSkyC*1.4+uKeyC*.45)+uLampC*.05; o=vec4(fogit(c,vW),a); }` });
}

// ---------------------------------------------------------------- lantern
export const LANTERN = { r: 0.16, h: 0.36, color: '#c8322a', color2: '#e0533a', glow: '#ff7a3a', k: 1.6, ribs: 8, cord: 0.5, tassel: 0.22, cap: '#d9a441' };
export function lantern(W, over = {}) {
  const P = { ...LANTERN, ...over }, G = new THREE.Group();
  const prof = (a) => P.r * (0.34 + 0.66 * Math.pow(Math.sin(Math.PI * a), 0.75));
  const pts = []; for (let i = 0; i <= 12; i++) { const a = i / 12; pts.push(new THREE.Vector2(prof(a), -P.h / 2 + P.h * a)); }
  const mat = paperMat(W, { color: P.color, color2: P.color2, trans: 1, emit: P.glow, emitK: P.k, mottle: 2, solid: true });
  G.add(new THREE.Mesh(new THREE.LatheGeometry(pts, 16), mat));
  const parts = [];
  for (let k = 0; k < P.ribs; k++) { const th = (k / P.ribs) * Math.PI * 2, cp = [];
    for (let i = 0; i <= 8; i++) { const a = i / 8, rr = prof(a) * 1.02; cp.push(new THREE.Vector3(Math.cos(th) * rr, -P.h / 2 + P.h * a, Math.sin(th) * rr)); }
    parts.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cp), 8, 0.0045, 3)); }
  const capR = P.r * 0.4;
  const capG = []; for (const sy of [-1, 1]) { const c = new THREE.CylinderGeometry(capR, capR * 1.06, 0.05, 12); c.translate(0, sy * (P.h / 2 + 0.02), 0); capG.push(c); }
  const cord = new THREE.CylinderGeometry(0.005, 0.005, P.cord, 4); cord.translate(0, P.h / 2 + P.cord / 2, 0); capG.push(cord);
  const knot = new THREE.SphereGeometry(0.018, 6, 4); knot.translate(0, -P.h / 2 - 0.06, 0); capG.push(knot);
  G.add(new THREE.Mesh(merge(parts.map((g) => g.index ? g.toNonIndexed() : g)), paperMat(W, { color: '#5a2418', trans: 0, solid: true })));
  G.add(new THREE.Mesh(merge(capG.map((g) => g.index ? g.toNonIndexed() : g)), paperMat(W, { color: P.cap, color2: '#b9862f', trans: 0, solid: true, gold: 0.5 })));
  if (P.tassel > 0) { const ts = []; for (let i = 0; i < 7; i++) { const x = (i - 3) * 0.009; ts.push(card([[x - 0.004, 0], [x + 0.004, 0], [x + 0.003, -P.tassel], [x - 0.003, -P.tassel]], 0.003)); }
    const tm = new THREE.Mesh(merge(ts), paperMat(W, { color: '#c8322a', color2: '#e8bc5c', trans: 0.6, mottle: 8 })); tm.position.y = -P.h / 2 - 0.07; G.add(tm);
    const tm2 = tm.clone(); tm2.rotation.y = Math.PI / 2; G.add(tm2); }
  return { group: G, mat, set(k) { mat.uniforms.uEmit.value.copy(V3(P.glow, k)); } };
}

// ---------------------------------------------------------------- tile roofs
// One slope: local x along the ridge (−w/2..w/2), y up the slope from the eave (0) to the ridge (L), z outward.
export function roofSlope({ w = 4, L = 2, rows = 9, tile = 0.2, seed = 1, scallop = 0.045, roll = 0.045 } = {}) {
  const R = rng(seed), rowH = L / rows, strips = [], rolls = [];
  const nC = Math.max(2, Math.round(w / tile)), tw = w / nC;
  for (let i = 0; i < rows; i++) {
    const off = (i % 2) * tw * 0.5, pts = [];
    for (let c = 0; c <= nC * 4; c++) { const x = -w / 2 + (c / (nC * 4)) * w, ph = ((x + w / 2 + off) / tw) % 1; pts.push([x, -scallop * Math.sin(Math.PI * ph) * (0.8 + 0.2 * R())]); }
    pts.push([w / 2, rowH * 1.5], [-w / 2, rowH * 1.5]);
    const s = card(pts, 0.014); s.rotateX(-0.09); s.translate(0, i * rowH, 0.022); strips.push(s);
  }
  for (let c = 0; c <= nC; c++) { const x = -w / 2 + c * tw; const cy = new THREE.CylinderGeometry(roll, roll, L, 6, 1, true, -Math.PI / 2, Math.PI); cy.translate(x, L / 2, 0.045); rolls.push(cy);
    const d = new THREE.CylinderGeometry(roll * 1.35, roll * 1.35, 0.03, 10); d.translate(x, -0.01, 0.045); rolls.push(d); }
  return { strips: merge(strips), rolls: merge(rolls) };
}
// swallow-tail ridge card (XY, centred, length w), extruded along z
export function ridgeGeo({ w = 4, h = 0.14, tail = 0.36, depth = 0.14 } = {}) {
  const W2 = w / 2, pts = [[-W2, 0], [W2, 0], [W2 + tail * 0.4, h * 0.6], [W2 + tail, h + tail * 0.75], [W2 + tail * 0.7, h + tail * 0.8], [W2 + tail * 0.42, h + tail * 0.4], [W2 + tail * 0.12, h]];
  const all = [...pts, ...pts.slice(2).reverse().map(([x, y]) => [-x, y])];
  return card(all, depth);
}
export const ROOF = { pitch: 0.5, over: 0.5, side: 0.45, rows: 9, tile: 0.2, tileC: '#3b3d44', tileC2: '#4e5058', rollC: '#2a2c33', trim: '#5a3f2c', trim2: '#6e4e36', gold: 0.5, swallow: 0.36 };
export function gableRoof(W, { w = 3.4, d = 2.6, eaveY = 2.2, seed = 1, mats = null, ...over } = {}) {
  const P = { ...ROOF, ...over }, G = new THREE.Group();
  const run = d / 2 + P.over, L = run / Math.cos(P.pitch), rw = w + 2 * P.side, ridgeY = eaveY + run * Math.tan(P.pitch);
  const M = mats || roofMats(W, P);
  const sl = roofSlope({ w: rw, L, rows: P.rows, tile: P.tile, seed });
  for (const r of [0, Math.PI]) { const outer = new THREE.Group(); outer.rotation.y = r; G.add(outer);
    const sg = new THREE.Group(); sg.rotation.x = P.pitch - Math.PI / 2; sg.position.set(0, eaveY, run); outer.add(sg);
    sg.add(new THREE.Mesh(sl.strips, M.tile)); sg.add(new THREE.Mesh(sl.rolls, M.roll));
    // fascia board + rafter ends under the eave
    const tr = [box(rw + 0.04, 0.05, 0.09, 0, 0.0, -0.02)];
    for (let x = -rw / 2 + 0.1; x <= rw / 2 - 0.05; x += 0.24) tr.push(box(0.05, 0.05, 0.3, x, 0.12, -0.07));
    sg.add(new THREE.Mesh(merge(tr), M.trim)); }
  // ridge
  const rg = new THREE.Mesh(ridgeGeo({ w: rw - 0.1, h: 0.12, tail: P.swallow, depth: 0.16 }), M.ridge); rg.position.set(0, ridgeY - 0.02, 0); G.add(rg);
  // bargeboards along the gable edges
  const bb = [];
  for (const sx of [-1, 1]) for (const zs of [-1, 1]) { const b = new THREE.BoxGeometry(0.05, 0.12, L + 0.05); b.rotateX(zs * P.pitch); b.translate(sx * (rw / 2 + 0.02), (eaveY + ridgeY) / 2, zs * run / 2); bb.push(b); }
  G.add(new THREE.Mesh(merge(bb), M.trim));
  return Object.assign(G, { ridgeY, run, L, rw });
}
export function roofMats(W, P = ROOF) {
  return { tile: paperMat(W, { color: P.tileC, color2: P.tileC2, trans: 0.05, mottle: 5, grain: 1.2 }), roll: paperMat(W, { color: P.rollC, color2: P.tileC, trans: 0, solid: true, mottle: 3 }),
    ridge: paperMat(W, { color: P.rollC, color2: '#3a3c44', trans: 0.05, gold: 0.15, mottle: 3 }), trim: paperMat(W, { color: P.trim, color2: P.trim2, trans: 0.05, solid: true, mottle: 4 }) };
}
// curved post bracket (雀替): in XY, from the post (x=0) out along +x, hanging below y=0
export function bracketGeo(s = 0.35, depth = 0.04) {
  const pts = [[0, 0], [s, 0], [s * 0.95, -s * 0.12]]; for (let i = 0; i <= 8; i++) { const a = (i / 8) * Math.PI / 2; pts.push([s * 0.9 * Math.cos(a) * (1 - 0.1 * Math.sin(a * 4)), -s * 0.12 - s * 0.75 * Math.sin(a)]); }
  pts.push([0, -s * 0.9]); return card(pts, depth);
}

// ---------------------------------------------------------------- 長春祠-like shrine pavilion on a marble terrace
export function pavilion(W, { s = 1, marble = null } = {}) {
  const G = new THREE.Group(); G.scale.setScalar(s);
  const red = paperMat(W, { color: '#b8302a', color2: '#cf4632', trans: 0.15, solid: true, mottle: 3 });
  const redT = paperMat(W, { color: '#a8262a', color2: '#c4382c', trans: 0.1, gold: 1 });
  const white = paperMat(W, { color: '#efe9de', color2: '#d9d1c3', trans: 0.05, solid: true, mottle: 3 });
  const glow = paperMat(W, { color: '#f4d9a6', trans: 0.9, emit: '#ffb060', emitK: 0.8 });
  G.add(new THREE.Mesh(box(3.0, 0.5, 2.0, 0, -0.25, 0), marble || white));
  const bal = []; for (let x = -1.45; x <= 1.46; x += 0.29) bal.push(box(0.06, 0.32, 0.06, x, 0.16, 0.95)); bal.push(box(2.96, 0.05, 0.08, 0, 0.32, 0.95), box(2.96, 0.04, 0.06, 0, 0.1, 0.95));
  for (const sx of [-1, 1]) { for (let z = -0.9; z <= 0.95; z += 0.3) bal.push(box(0.06, 0.32, 0.06, sx * 1.45, 0.16, z)); bal.push(box(0.08, 0.05, 1.9, sx * 1.45, 0.32, 0)); }
  G.add(new THREE.Mesh(merge(bal), white));
  const col = []; for (const x of [-0.8, 0.8]) for (const z of [-0.45, 0.45]) { const c = new THREE.CylinderGeometry(0.06, 0.07, 1.15, 8); c.translate(x, 0.575, z); col.push(c); }
  col.push(box(1.84, 0.12, 0.12, 0, 1.15, 0.45), box(1.84, 0.12, 0.12, 0, 1.15, -0.45), box(0.12, 0.12, 1.0, -0.8, 1.15, 0), box(0.12, 0.12, 1.0, 0.8, 1.15, 0));
  G.add(new THREE.Mesh(merge(col.map((g) => g.index ? g.toNonIndexed() : g)), red));
  const fr = new THREE.Mesh(card(rect(1.84, 0.16), 0.02), redT); fr.position.set(0, 1.0, 0.48); G.add(fr);
  const bk = new THREE.Mesh(card(rect(1.5, 0.95), 0.02), glow); bk.position.set(0, 0.03, -0.35); G.add(bk);
  // double-eave hip roof, dark tile with upturned corners and a gold finial
  const tileM = paperMat(W, { color: '#3b3d44', color2: '#4e5058', trans: 0.05, solid: true, mottle: 5 });
  const r1 = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 1.3, 0.34, 4, 1, true), tileM); r1.rotation.y = Math.PI / 4; r1.scale.set(1.45, 1, 0.85); r1.position.y = 1.38; G.add(r1);
  const r2 = new THREE.Mesh(new THREE.CylinderGeometry(0.0, 0.78, 0.52, 4, 1, false), tileM); r2.rotation.y = Math.PI / 4; r2.scale.set(1.35, 1, 0.8); r2.position.y = 1.86; G.add(r2);
  const curl = []; for (const [x, z, y, k] of [[1.32, 0.8, 1.2, 1], [1.32, -0.8, 1.2, 1], [-1.32, 0.8, 1.2, 1], [-1.32, -0.8, 1.2, 1], [0.78, 0.47, 1.6, 0.7], [0.78, -0.47, 1.6, 0.7], [-0.78, 0.47, 1.6, 0.7], [-0.78, -0.47, 1.6, 0.7]]) {
    const c = card([[0, 0], [0.22 * k, 0.02], [0.3 * k, 0.16 * k], [0.24 * k, 0.07]], 0.05); c.rotateY(-Math.atan2(z, x)); c.translate(x, y, z); curl.push(c); }
  G.add(new THREE.Mesh(merge(curl), tileM));
  const fin = new THREE.Mesh(merge([new THREE.SphereGeometry(0.07, 8, 6).toNonIndexed(), (() => { const c = new THREE.ConeGeometry(0.04, 0.22, 6); c.translate(0, 0.14, 0); return c.toNonIndexed(); })()]), paperMat(W, { color: '#d9a441', trans: 0, solid: true, gold: 1 })); fin.position.y = 2.16; G.add(fin);
  return { group: G, glow };
}

// ---------------------------------------------------------------- 宜蘭 red-brick 三合院 at night
export function farmhouse(W, { seed = 1, lit = 1, mats = null } = {}) {
  const R = rng(seed), G = new THREE.Group();
  const brick = paperMat(W, { color: '#6e2f24', color2: '#83402e', trans: 0, solid: true, mottle: 7, grain: 1.6 });
  const stone = paperMat(W, { color: '#5a5650', color2: '#6a655c', trans: 0, solid: true, mottle: 5 });
  const win = paperMat(W, { color: '#ffcf8a', trans: 0.9, emit: '#ffae55', emitK: 1.1 * lit, mottle: 2 });
  const dark = paperMat(W, { color: '#2a1d16', trans: 0, solid: true });
  const RM = mats || roofMats(W, { ...ROOF, tileC: '#2e3038', tileC2: '#3a3c44', rollC: '#24262c', trim: '#3a2a20', trim2: '#4a3628' });
  const wing = (w, d, h, x, z, ry, nWin) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; G.add(g);
    g.add(new THREE.Mesh(box(w, 0.35, d + 0.04, 0, 0.175, 0), stone)); g.add(new THREE.Mesh(box(w, h - 0.35, d, 0, 0.35 + (h - 0.35) / 2, 0), brick));
    const rf = gableRoof(W, { w, d, eaveY: h, seed: seed * 3 + nWin, mats: RM, rows: 6, tile: 0.3, over: 0.3, side: 0.25, swallow: 0.28 }); g.add(rf);
    const bars = [];
    for (let i = 0; i < nWin; i++) { const x = -w / 2 + (i + 0.5) * w / nWin; const on = R() < 0.75;
      const p = new THREE.Mesh(card(rect(0.5, 0.55), 0.01), on ? win : dark); p.position.set(x, 0.85, d / 2 + 0.01); g.add(p);
      for (let k = 1; k < 4; k++) bars.push(box(0.025, 0.55, 0.03, x - 0.25 + k * 0.125, 1.125, d / 2 + 0.025)); bars.push(box(0.56, 0.04, 0.04, x, 0.85, d / 2 + 0.025), box(0.56, 0.04, 0.04, x, 1.4, d / 2 + 0.025)); }
    if (bars.length) g.add(new THREE.Mesh(merge(bars), dark));
    return g; };
  wing(5.2, 2.0, 1.9, 0, 0, 0, 2);
  const door = new THREE.Mesh(card(rect(0.7, 1.15), 0.01), win); door.position.set(0, 0.35, 1.02); G.add(door);
  wing(3.4, 1.6, 1.6, -3.3, 2.0, Math.PI / 2, 2); wing(3.4, 1.6, 1.6, 3.3, 2.0, -Math.PI / 2, 2);
  return { group: G, win };
}

// ---------------------------------------------------------------- a fern / grass tuft (fan of cut fronds) for scatter
export function fernTuft({ n = 7, len = 0.55, seed = 3, droop = 0.5 } = {}) {
  const R = rng(seed), parts = [];
  for (let i = 0; i < n; i++) { const L = len * (0.65 + R() * 0.5), pts = [[0, 0]];
    const k = 6; for (let j = 1; j <= k; j++) { const t = j / k; pts.push([L * t, 0.035 * (1 - t) + (j % 2 ? 0.05 : 0.015) * (1 - t)]); }
    for (let j = k; j >= 1; j--) { const t = j / k; pts.push([L * t, -0.035 * (1 - t) - (j % 2 ? 0.05 : 0.015) * (1 - t)]); }
    const f = card(pts, 0.004); f.rotateZ(0.25 + R() * 0.9 - droop * 0.3); f.rotateY((i / n) * Math.PI * 2 + R() * 0.4); parts.push(f); }
  return merge(parts);
}

// ---------------------------------------------------------------- diamond lattice (XY, x 0..w, y 0..h), bars along both diagonals
export function latticeGeo({ w = 0.8, h = 2, step = 0.2, bar = 0.03, depth = 0.04 } = {}) {
  const parts = [];
  for (const sg of [1, -1]) for (let c = -h; c <= w + h; c += step) {
    // line: y = sg*(x - c)  → clip to the rectangle
    const xs = []; for (const x of [0, w]) { const y = sg * (x - c); if (y >= 0 && y <= h) xs.push([x, y]); }
    for (const y of [0, h]) { const x = c + y / sg; if (x > 0 && x < w) xs.push([x, y]); }
    if (xs.length < 2) continue; const [a, b] = xs; const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.02) continue;
    const g = new THREE.BoxGeometry(L, bar, depth); g.rotateZ(Math.atan2(b[1] - a[1], b[0] - a[0])); g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0); parts.push(g); }
  return merge(parts);
}

// ---------------------------------------------------------------- red suspension footbridge (太魯閣 style)
// Local frame: deck from x=0 to x=span at y=0, centred on z=0. Towers stand at both ends.
export const BRIDGE = { span: 8.7, width: 1.5, towerH: 3.6, post: 0.3, towerZ: 0.92, sag: 2.55, cableTop: 3.3, hangers: 16, plank: 0.16, railH: 0.8 };
export function suspensionBridge(W, over = {}) {
  const P = { ...BRIDGE, ...over }, G = new THREE.Group(), R = rng(7);
  const red = paperMat(W, { color: '#b8302a', color2: '#cf4632', trans: 0.15, mottle: 3, solid: true });
  const redD = paperMat(W, { color: '#8e2420', color2: '#a42c26', trans: 0.1, mottle: 3, solid: true });
  const gold = paperMat(W, { color: '#e0b052', color2: '#c9973c', trans: 0, solid: true, gold: 0.6 });
  const plankA = paperMat(W, { color: '#7a4a32', color2: '#8c5a3a', trans: 0.05, mottle: 6, solid: true });
  const plankB = paperMat(W, { color: '#94623f', color2: '#a6724a', trans: 0.05, mottle: 6, solid: true });
  // planks (two tones, slight jitter), stringers, cross beams
  const pa = [], pb = [];
  for (let x = P.plank / 2, i = 0; x < P.span; x += P.plank, i++) { const g = new THREE.BoxGeometry(P.plank * 0.86, 0.05, P.width * (0.97 + R() * 0.03)); g.rotateY((R() - 0.5) * 0.02); g.translate(x, -0.025 + (R() - 0.5) * 0.006, (R() - 0.5) * 0.02); (i % 3 === 1 ? pb : pa).push(g); }
  G.add(new THREE.Mesh(merge(pa), plankA)); G.add(new THREE.Mesh(merge(pb), plankB));
  const under = []; for (const zs of [-1, 1]) under.push(box(P.span, 0.2, 0.08, P.span / 2, -0.12, zs * 0.76));
  for (let x = 0.5; x < P.span; x += 0.9) under.push(box(0.08, 0.08, P.width + 0.25, x, -0.2, 0));
  G.add(new THREE.Mesh(merge(under), redD));
  // railings: posts every 0.48, top + mid rail
  const rl = [];
  for (const zs of [-1, 1]) { for (let x = 0.3; x < P.span - 0.1; x += 0.48) rl.push(box(0.05, P.railH, 0.05, x, P.railH / 2, zs * 0.78));
    rl.push(box(P.span, 0.05, 0.06, P.span / 2, P.railH, zs * 0.78), box(P.span, 0.03, 0.035, P.span / 2, P.railH * 0.5, zs * 0.78)); }
  G.add(new THREE.Mesh(merge(rl), red));
  // towers: square posts with gold inset frames, a lintel with a gold panel, stepped caps and finials
  const tw = [], tg = [];
  const frameOn = (x, y0, y1, z, ax) => { const s = P.post / 2 + 0.006, i = P.post * 0.32, t = 0.022;
    for (const sd of [-1, 1]) { const off = sd * s;
      const ctr = ax === 'x' ? [x + off, z] : [x, z + off];
      const vert = (o) => ax === 'x' ? box(0.012, y1 - y0, t, ctr[0], (y0 + y1) / 2, ctr[1] + o) : box(t, y1 - y0, 0.012, ctr[0] + o, (y0 + y1) / 2, ctr[1]);
      const hor = (y) => ax === 'x' ? box(0.012, t, i * 2 + t, ctr[0], y, ctr[1]) : box(i * 2 + t, t, 0.012, ctr[0], y, ctr[1]);
      tg.push(vert(-i), vert(i), hor(y0), hor(y1)); } };
  for (const X of [0, P.span]) {
    for (const zs of [-1, 1]) { const z = zs * P.towerZ;
      tw.push(box(P.post + 0.08, 0.3, P.post + 0.08, X, 0.15, z), box(P.post, P.towerH, P.post, X, P.towerH / 2, z));
      frameOn(X, 0.45, P.towerH - 0.35, z, 'x'); frameOn(X, 0.45, P.towerH - 0.35, z, 'z');
      tw.push(box(P.post + 0.12, 0.08, P.post + 0.12, X, P.towerH + 0.04, z), box(P.post * 0.8, 0.16, P.post * 0.8, X, P.towerH + 0.16, z));
      tg.push(box(P.post + 0.2, 0.05, P.post + 0.2, X, P.towerH + 0.265, z), box(P.post + 0.12, 0.04, P.post + 0.12, X, P.towerH - 0.02, z));
      const fin = new THREE.ConeGeometry(P.post * 0.42, 0.26, 4); fin.rotateY(Math.PI / 4); fin.translate(X, P.towerH + 0.42, z); tg.push(fin);
      tg.push(box(P.post + 0.1, 0.05, P.post + 0.1, X, 0.32, z)); }
    tw.push(box(P.post * 0.8, 0.36, 2 * P.towerZ, X, P.towerH - 0.55, 0), box(P.post * 0.7, 0.12, 2 * P.towerZ, X, P.towerH - 1.05, 0));
    tg.push(box(P.post * 0.8 + 0.02, 0.025, 2 * P.towerZ - 0.3, X, P.towerH - 0.42, 0), box(P.post * 0.8 + 0.02, 0.025, 2 * P.towerZ - 0.3, X, P.towerH - 0.68, 0)); }
  G.add(new THREE.Mesh(merge(tw.map((g) => g.index ? g.toNonIndexed() : g)), red)); G.add(new THREE.Mesh(merge(tg.map((g) => g.index ? g.toNonIndexed() : g)), gold));
  // twisted-cord main cables (two strands spiralling round the catenary), saddles, hangers, far backstays
  const cy = (t) => P.cableTop - P.sag * Math.pow(Math.sin(Math.PI * t), 0.8);
  const cab = [];
  for (const zs of [-1, 1]) { const zc = zs * 0.84;
    for (const k of [0, 1]) { const pts = []; for (let i = 0; i <= 120; i++) { const t = i / 120, a = t * 90 + k * Math.PI; pts.push(new THREE.Vector3(t * P.span, cy(t) + Math.sin(a) * 0.022, zc + Math.cos(a) * 0.022)); }
      cab.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 160, 0.024, 5)); }
    for (let i = 1; i < P.hangers; i++) { const t = i / P.hangers, x = t * P.span, y = cy(t); const h = new THREE.CylinderGeometry(0.011, 0.011, y - P.railH, 4); h.translate(x, P.railH + (y - P.railH) / 2, zs * 0.8); cab.push(h);
      const cl = new THREE.TorusGeometry(0.03, 0.01, 4, 8); cl.rotateY(Math.PI / 2); cl.translate(x, y, zc); cab.push(cl); }
    const bk = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(P.span, P.cableTop, zc), new THREE.Vector3(P.span + 1.2, 1.8, zc * 1.6), new THREE.Vector3(P.span + 2.2, 0.3, zc * 2)]), 12, 0.03, 5); cab.push(bk); }
  G.add(new THREE.Mesh(merge(cab.map((g) => g.index ? g.toNonIndexed() : g)), red));
  return { group: G, red, gold, params: P };
}
