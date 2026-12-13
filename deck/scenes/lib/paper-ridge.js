// Helpers shared by S-ridge (合歡山) and S-lanterns (平溪 → 竹山): glow sprites, small paper birds (岩鷚 / 金翼白眉),
// 箭竹 grass tufts, white dead-fir skeletons, faceted paper rocks, photo/page stacks, square 天燈 (sky lanterns), and a
// copy of the S1 bamboo workshop set (copied from workshop.js, not imported) for the dawn bookend.
import * as THREE from 'three';
import { rng } from '@engine/engine/util.js';
import { P3 } from './kit.js';
import { paperMat, card, ridge, bambooStalk, scatter, merge, V3, blob } from './paper.js';
import { workshopKit } from './props-lanterns.js';

// additive camera-facing glow (bloom does the rest)
export function glow(color, size = 1, k = 4) {
  const U = { uC: { value: V3(color) }, uI: { value: k }, uS: { value: size } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `${P3} in vec3 position; uniform mat4 projectionMatrix,modelViewMatrix; uniform float uS; out vec2 vQ; void main(){ vec4 mv=modelViewMatrix*vec4(0.,0.,0.,1.); mv.xy+=position.xy*uS; vQ=position.xy*2.; gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `${P3} in vec2 vQ; out vec4 o; uniform vec3 uC; uniform float uI; void main(){ float r=length(vQ); float a=exp(-r*r*9.)+.25*exp(-r*r*2.2); a*=smoothstep(1.,.75,r); o=vec4(uC*uI*a,1.); }` }));
  m.frustumCulled = false; m.renderOrder = 9;
  return { mesh: m, U, set(c, k2, s2) { if (c) U.uC.value.copy(V3(c)); if (k2 != null) U.uI.value = k2; if (s2 != null) U.uS.value = s2; m.visible = U.uI.value > 1e-3 && U.uS.value > 1e-4; } };
}

// a small cut-paper songbird, facing +x, feet at y=0. kind: 'accentor' (岩鷚) | 'whitebrow' (金翼白眉)
export function smallBird(W, { kind = 'accentor', scale = 0.16 } = {}) {
  const pal = kind === 'accentor'
    ? { body: '#8a6a50', body2: '#6e5240', head: '#7d7f86', belly: '#b0552e', wing: '#5a4232', brow: null }
    : { body: '#6f6a4a', body2: '#5c5a3e', head: '#5a5c60', belly: '#8d8a70', wing: '#d3a22c', brow: '#f2efe6' };
  const G = new THREE.Group(), B = new THREE.Group(); G.add(B);
  const m = (c, c2, o = {}) => paperMat(W, { color: c, color2: c2 || c, trans: 0.3, mottle: 5, ...o });
  const body = new THREE.Mesh(new THREE.IcosahedronGeometry(0.5, 1), m(pal.body, pal.body2)); body.scale.set(1.3, 0.92, 0.85); body.position.y = 0.62; B.add(body);
  const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.33, 1), m(pal.head)); head.position.set(0.58, 0.98, 0); B.add(head);
  const belly = new THREE.Mesh(card([[0, 0], [0.5, 0.05], [0.55, 0.32], [0.1, 0.36]], 0.01), m(pal.belly)); belly.position.set(-0.05, 0.38, 0.38); B.add(belly);
  const belly2 = belly.clone(); belly2.position.z = -0.38; B.add(belly2);
  const wing = new THREE.Mesh(card([[0.3, 0], [-0.55, -0.05], [-0.75, 0.12], [0.1, 0.28]], 0.012), m(pal.wing)); wing.position.set(0, 0.68, 0.42); B.add(wing);
  const wing2 = wing.clone(); wing2.position.z = -0.42; B.add(wing2);
  const tail = new THREE.Mesh(card([[0, -0.08], [-0.6, -0.14], [-0.62, 0.1], [0, 0.08]], 0.012), m(pal.body2)); tail.rotation.x = -Math.PI / 2; tail.position.set(-0.55, 0.72, 0); tail.rotation.z = 0.35; B.add(tail);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.26, 5), m('#2a2420')); beak.rotation.z = -Math.PI / 2; beak.position.set(0.95, 0.98, 0); B.add(beak);
  for (const zs of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.CircleGeometry(0.06, 10), m('#0e0f12', null, { trans: 0 })); eye.position.set(0.72, 1.04, 0.27 * zs); if (zs < 0) eye.rotation.y = Math.PI; B.add(eye);
    if (pal.brow) { const br = new THREE.Mesh(card([[0, 0], [0.38, 0.02], [0.36, 0.07], [0, 0.06]], 0.006), m(pal.brow)); br.position.set(0.5, 1.12, 0.28 * zs); B.add(br); }
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.36, 4), m('#c98a6a')); leg.position.set(0.05, 0.16, 0.12 * zs); B.add(leg);
  }
  G.scale.setScalar(scale);
  const api = { group: G, body: B,
    // hop: 0..1 phase-driven bounce; peck: head-down tilt 0..1
    pose(t, { hop = 0, peck = 0 } = {}) { B.position.y = Math.abs(Math.sin(t * 7)) * 0.5 * hop; B.rotation.z = -peck * 0.55 + Math.sin(t * 3.1) * 0.03; return api; } };
  return api;
}

// 箭竹 (Yushania) tuft: short stems with narrow lance leaves that arch outward (each blade a tapered card bent along its
// length), plus a few upright stem cards — reads as dwarf bamboo, not lawn grass
export function grassTuft({ h = 0.55, n = 11, seed = 3 } = {}) {
  const R = rng(seed), parts = [];
  for (let i = 0; i < n; i++) { const L = h * (0.6 + R() * 0.55), w = 0.022 + R() * 0.014, bend = 0.12 + R() * 0.3;
    const pts = [[-w * 0.5, 0], [w * 0.5, 0], [w, L * 0.35], [w * 0.8, L * 0.7], [0.004, L], [-w * 0.6, L * 0.72], [-w * 0.9, L * 0.35]];
    const b = card(pts, 0.003); const p = b.getAttribute('position');
    for (let k = 0; k < p.count; k++) { const t = p.getY(k) / L; p.setZ(k, p.getZ(k) + bend * L * t * t); p.setY(k, p.getY(k) * (1 - 0.18 * bend * t)); }
    b.computeVertexNormals(); b.rotateX(-(0.08 + R() * 0.3)); b.rotateY(R() * Math.PI * 2); b.translate((R() - 0.5) * 0.12, 0, (R() - 0.5) * 0.12); parts.push(b); }
  for (let i = 0; i < 3; i++) { const L = h * (0.5 + R() * 0.3); const st = card([[-0.006, 0], [0.006, 0], [0.004, L], [-0.004, L]], 0.004); st.rotateY(R() * 3); st.rotateZ((R() - 0.5) * 0.3); st.translate((R() - 0.5) * 0.08, 0, (R() - 0.5) * 0.08); parts.push(st); }
  return merge(parts);
}
// a bleached dead fir (合歡山 白木林): bare trunk + a few broken branches
export function deadFir({ h = 4, seed = 5 } = {}) {
  // 白木林: a bleached, slightly twisting trunk snapped at the top (a split, jagged crown), short broken branch stubs
  // spiralling up, and two or three longer dead limbs angled up
  const R = rng(seed), parts = [];
  const tr = new THREE.CylinderGeometry(0.035, 0.12, h, 7, 6); const p = tr.getAttribute('position');
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) / h + 0.5; p.setX(i, p.getX(i) + Math.sin(y * 3 + seed) * 0.06 * y); p.setZ(i, p.getZ(i) + Math.cos(y * 2.3 + seed) * 0.05 * y); }
  tr.computeVertexNormals(); tr.translate(0, h / 2, 0); parts.push(tr);
  for (let k = 0; k < 3; k++) { const sp = new THREE.ConeGeometry(0.025, 0.25 + R() * 0.3, 4); sp.translate(0, 0.12, 0); sp.rotateZ((R() - 0.5) * 0.5); sp.rotateY(k * 2.1); sp.translate(Math.sin(3 + seed) * 0.06, h - 0.02, Math.cos(2.3 + seed) * 0.05); parts.push(sp); }
  for (let i = 0; i < 14; i++) { const y = h * (0.22 + (i / 14) * 0.72), long = i % 5 === 2, L = long ? (1 - y / h) * 1.2 + 0.35 : 0.12 + R() * 0.2;
    const br = new THREE.CylinderGeometry(0.008, long ? 0.03 : 0.022, L, 4); br.translate(0, L / 2, 0); br.rotateZ(-(long ? 0.9 + R() * 0.3 : 1.2 + R() * 0.4)); br.rotateY(i * 2.4 + R()); br.translate(0, y, 0); parts.push(br); }
  return merge(parts);
}
// a faceted folded-paper rock: width w, height h, depth d, sitting on y=0 (flat-ish top)
export function rockGeo({ w = 2, h = 0.6, d = 1.2, seed = 9, flat = 0.75 } = {}) {
  const R = rng(seed); const g = new THREE.IcosahedronGeometry(1, 1); const p = g.getAttribute('position');
  const cache = new Map();
  for (let i = 0; i < p.count; i++) { const key = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`; let j = cache.get(key); if (!j) { j = 0.85 + R() * 0.3; cache.set(key, j); }
    let x = p.getX(i) * j, y = p.getY(i) * j, z = p.getZ(i) * j; if (y > 0.25) y = 0.25 + (y - 0.25) * (1 - flat); y = Math.max(y, -0.4);
    p.setXYZ(i, x * w / 2, (y + 0.4) / 0.65 * h, z * d / 2); }
  g.computeVertexNormals(); return g;
}
// a neat stack of thin sheets (photos/pages) as an InstancedMesh in a Group; colors cycles through `cols`
export function sheetStack(W, { n = 20, w = 0.26, d = 0.19, th = 0.007, cols = ['#ffffff'], seed = 1, jitter = 0.02, mat = null, trans = 0.2 } = {}) {
  const M = mat || paperMat(W, { color: '#f1ead9', color2: '#e3d6b8', trans, inst: true, ic: true, mottle: 6 });
  const mesh = scatter(new THREE.BoxGeometry(w, th, d), M, n, (i, R) => ({ p: [(R() - 0.5) * jitter, th / 2 + i * th * 1.05, (R() - 0.5) * jitter], r: [0, (R() - 0.5) * 0.25, 0], c: cols[i % cols.length] }), seed);
  const g = new THREE.Group(); g.add(mesh); return { group: g, mesh, height: n * th * 1.05 };
}

// square paper sky lantern (天燈): wider at the top, open bamboo-ring mouth at the bottom, origin at the mouth centre
export function lanternGeo({ h = 1, r0 = 0.3, r1 = 0.42 } = {}) {
  const prof = [[r0 * 0.98, 0], [r0, 0.02], [lerp(r0, r1, 0.45) * 1.04, h * 0.45], [r1, h * 0.9], [r1 * 0.9, h * 0.98], [0.001, h]].map(([x, y]) => new THREE.Vector2(x, y));
  let g = new THREE.LatheGeometry(prof, 4); g.rotateY(Math.PI / 4); if (g.index) g = g.toNonIndexed(); g.computeVertexNormals(); return g;
}
const lerp = (a, b, t) => a + (b - a) * t;
// face half-width of the square lantern at height y (for placing text on the front face, which faces +z)
export const lanternFace = (y, { h = 1, r0 = 0.3, r1 = 0.42 } = {}) => { const r = y < h * 0.45 ? lerp(r0, lerp(r0, r1, 0.45) * 1.04, y / (h * 0.45)) : lerp(lerp(r0, r1, 0.45) * 1.04, r1, (y - h * 0.45) / (h * 0.45)); return r * Math.SQRT1_2; };

// ---------------------------------------------------------------- S1's bamboo workshop, rebuilt for the dawn bookend
// (copied from deck/scenes/workshop.js — same proportions & materials; desk is left clear)
export function bambooWorkshop(W) {
  const G = new THREE.Group();
  [['#5d6f86', 60, 9, -90, 1], ['#4f6074', 48, 6.5, -60, 2], ['#44543f', 40, 4, -38, 3]].forEach(([c, w, h, z, sd]) => { const m = new THREE.Mesh(ridge({ w, h, seed: sd, rough: 0.8 }), paperMat(W, { color: c, color2: c, trans: 0, grain: 0.6 })); m.position.set(0, -0.5, z); G.add(m); });
  const gnd = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), paperMat(W, { color: '#4a5634', color2: '#5a6a3a', trans: 0, mottle: 0.25 })); gnd.rotation.x = -Math.PI / 2; G.add(gnd);
  const bam = paperMat(W, { color: '#5f8a4a', color2: '#7da55a', trans: 0.45, sway: 0.35, inst: true, ic: true, mottle: 4 });
  G.add(scatter(bambooStalk({ h: 9, r: 0.075, leaves: 9, seed: 11 }), bam, 170, (i, R) => {
    const a = R() * Math.PI * 2, rad = 4.2 + Math.pow(R(), 0.7) * 26; let x = Math.cos(a) * rad, z = Math.sin(a) * rad - 4; if (z > 3 && Math.abs(x) < 7) z -= 9; if (Math.abs(x) < 3.4 && z > -3.2) x += x < 0 ? -3.6 : 3.6;
    return { p: [x, 0, z], r: [(R() - 0.5) * 0.12, R() * 6.28, (R() - 0.5) * 0.12], s: [1, 0.7 + R() * 0.6, 1], c: ['#ffffff', '#c9d9b8', '#9fb08f', '#e4efcf'][i % 4] }; }, 21));
  // the structure (posts, lashings, floor, thatch, rafters, shoji, desk, stool) is built in props-lanterns.js#workshopKit
  const WK = workshopKit(W); G.add(WK.mesh);
  const cane = paperMat(W, { color: '#c9a46a', color2: '#a9824c', trans: 0.1, grain: 1.4 });
  // the one finished report: a bound booklet with a gold-trimmed cover, plus the brush laid beside it
  const rep = new THREE.Group(); rep.position.set(0.35, 0.98, -0.12); rep.rotation.y = 0.18; G.add(rep);
  const pages = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, 0.56), paperMat(W, { color: '#f3ecdc', color2: '#e7dcc4', trans: 0.2 })); pages.position.y = 0.025; rep.add(pages);
  const cover = new THREE.Mesh(card([[-0.22, -0.29], [0.22, -0.29], [0.22, 0.29], [-0.22, 0.29]], 0.008), paperMat(W, { color: '#2f5f9a', color2: '#3c6fae', trans: 0.15, gold: 1 })); cover.rotation.x = -Math.PI / 2; cover.position.y = 0.056; rep.add(cover);
  const brush = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.34, 5), cane); brush.rotation.set(Math.PI / 2, 0, Math.PI / 2); brush.position.set(0.95, 1.005, -0.03); G.add(brush);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.06, 6), paperMat(W, { color: '#1a1614', solid: true, trans: 0 })); tip.rotation.z = -Math.PI / 2; tip.position.set(1.15, 1.005, -0.03); G.add(tip);
  // hanging 燈籠 (red tissue over bamboo ribs, gold caps, tassel); its glow breathes via lanMat.uniforms.uEmK
  const lantern = new THREE.Group(); lantern.position.set(0.2, 2.25, 0.2); G.add(lantern); lantern.add(WK.lanMesh);
  const lanMat = WK.lanMat;
  { const bb = blob(0.9, 0.35); bb.position.set(0.5, 0.255, -0.3); G.add(bb); }
  return { group: G, lantern, lanMat, report: rep, cover };
}
