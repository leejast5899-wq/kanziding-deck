// Craft props for the coast/tea/workshop scenes (七股潟湖 · 坪林茶園 · 竹山工作室), built like the magpie: parametric
// functions with a params object + seeded variation (rng), cut-paper construction you can read (planks, lashings, tile rows,
// shells, feather fingers). Refs: art-src/ref/coast/*.png.
// Rule used throughout: anything merged/rotated in geometry space uses paperMat(..., solid: true) (else its faces read as
// cream "cut edge"); cards that should show a cream cut edge are kept as their own mesh and rotated as a mesh.
import * as THREE from 'three';
import { rng } from '@engine/engine/util.js';
import { card, merge, paperMat } from './paper.js';

// ---------------------------------------------------------------- geometry helpers
const EU = new THREE.Euler(), MX = new THREE.Matrix4();
const place = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { if (rx || ry || rz) g.applyMatrix4(MX.makeRotationFromEuler(EU.set(rx, ry, rz, 'YXZ'))); g.translate(x, y, z); return g; };
export const bx = (w, h, d, x, y, z, rx, ry, rz) => place(new THREE.BoxGeometry(w, h, d), x, y, z, rx, ry, rz);
export const cy = (r0, r1, h, x, y, z, seg = 7, rx, ry, rz) => place(new THREE.CylinderGeometry(r0, r1, h, seg), x, y, z, rx, ry, rz);
export function rod(a, b, r, seg = 6, r2 = r) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), L = d.length();
  const g = new THREE.CylinderGeometry(r2, r, L, seg); g.translate(0, L / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate(...a); return g;
}
const ring = (r, t, x, y, z, rx = Math.PI / 2, ry = 0, seg = 16) => place(new THREE.TorusGeometry(r, t, 4, seg), x, y, z, rx, ry, 0);
const sph = (rx, ry, rz, x, y, z, w = 10, h = 7) => { const g = new THREE.SphereGeometry(1, w, h); g.scale(rx, ry, rz); g.translate(x, y, z); return g; };
const tube = (pts, r, seg = 10, rs = 6) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), seg, r, rs, false);
// a bamboo pole between two points: segments + raised nodes
export function bamboo(a, b, r, { seg = 0.5, seed = 1 } = {}) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), L = d.length(), R = rng(seed), parts = [];
  parts.push(new THREE.CylinderGeometry(r * 0.97, r, L, 7, 1, true).translate(0, L / 2, 0));
  for (let y = seg * (0.4 + R() * 0.5); y < L - 0.05; y += seg * (0.85 + R() * 0.3)) parts.push(new THREE.CylinderGeometry(r * 1.13, r * 1.13, Math.min(0.03, r * 0.5), 7).translate(0, y, 0));
  const g = merge(parts); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate(...a); return g;
}
// rope lashing around a pole at a joint: a few wraps (tori) + an X
export function lashing(x, y, z, r, { axis = 'y', n = 3, w = 0.016 } = {}) {
  const parts = []; for (let i = 0; i < n; i++) { const t = new THREE.TorusGeometry(r * 1.12, w * 0.5, 4, 14); if (axis === 'y') t.rotateX(Math.PI / 2); else if (axis === 'x') t.rotateY(Math.PI / 2);
    const o = (i - (n - 1) / 2) * w * 1.1; t.translate(x + (axis === 'x' ? o : 0), y + (axis === 'y' ? o : 0), z + (axis === 'z' ? o : 0)); parts.push(t); }
  return merge(parts);
}
// collect geometries per material, then one mesh per material
export function bucket() {
  const B = new Map();
  return {
    add(mat, ...g) { if (!B.has(mat)) B.set(mat, []); B.get(mat).push(...g.flat()); return this; },
    build(group = new THREE.Group()) { for (const [m, gs] of B) if (gs.length) { const me = new THREE.Mesh(merge(gs), m); group.add(me); } return group; },
  };
}
const solid = (W, color, color2 = null, o = {}) => paperMat(W, { color, color2: color2 || color, trans: 0.06, solid: true, mottle: 3, ...o });

// ---------------------------------------------------------------- 蚵寮 oyster-farm stilt hut
// Origin on the water surface at the hut's centre; front (+z) has a plank porch with railing + ladder.
export const HUT = { w: 2.3, d: 1.7, deck: 1.15, wall: 1.15, porch: 0.62, pitch: 0.5, over: 0.26, plank: 0.15, seed: 3 };
export function stiltHut(W, o = {}) {
  const P = { ...HUT, ...o }, R = rng(P.seed), B = bucket(), G = new THREE.Group();
  const post = solid(W, '#5a4632', '#6d5539'), plankA = solid(W, '#9a8a74', '#857661', { mottle: 5 }), plankB = solid(W, '#b1a185', '#9d8d72', { mottle: 5 });
  const trim = solid(W, '#4a3a2b', '#5a4733'), roofA = solid(W, '#5d5b5c', '#6c6866', { mottle: 6 }), roofB = solid(W, '#6f6a64', '#7f776c', { mottle: 6 }), rust = solid(W, '#7a5d4a', '#86654c');
  const rope = solid(W, '#c9b48a', '#b39c70'), foam = solid(W, '#f2efe6', '#e2ddd0'), basket = solid(W, '#c9a46a', '#a9824c', { grain: 2 });
  const lit = paperMat(W, { color: '#f4d9a0', color2: '#eec98a', trans: 0.9, emit: '#ffb45a', emitK: 0.55, solid: true });
  const { w, d, deck: H, wall: WH, porch: PO } = P, zf = d / 2, zp = d / 2 + PO;
  // stilts + X bracing below the deck
  const PX = [-w / 2, 0, w / 2], PZ = [-d / 2, zp - 0.05];
  for (const x of PX) for (const z of PZ) B.add(post, cy(0.05, 0.06, H + 0.55, x + (R() - 0.5) * 0.03, (H - 0.55) / 2, z, 6));
  for (const z of PZ) for (let i = 0; i < 2; i++) { const x0 = PX[i], x1 = PX[i + 1]; B.add(post, rod([x0, 0.1, z], [x1, H - 0.08, z], 0.022, 5), rod([x1, 0.1, z], [x0, H - 0.08, z], 0.022, 5)); }
  for (const x of [-w / 2, w / 2]) B.add(post, rod([x, 0.15, PZ[0]], [x, H - 0.08, PZ[1]], 0.022, 5));
  for (const z of PZ) B.add(trim, bx(w + 0.2, 0.08, 0.1, 0, H - 0.06, z));
  // plank deck (boards run front-back, small gaps, two tones)
  for (let x = -w / 2 - 0.08; x < w / 2 + 0.08; x += P.plank) B.add(R() > 0.45 ? plankA : plankB, bx(P.plank - 0.018, 0.04, d + PO + 0.12, x + P.plank / 2, H, (zp - d / 2) / 2 - 0.0 + (R() - 0.5) * 0.03));
  // walls: vertical boards with battens; window (front, left) and door (front, right) left open
  const win = [-0.85, -0.25, H + 0.48, H + 0.92], door = [0.28, 0.78, H, H + 0.98];
  const wallBoards = (len, fn) => { for (let u = -len / 2; u < len / 2 - 0.01; u += P.plank) fn(u + P.plank / 2, R() > 0.5 ? plankA : plankB, R()); };
  wallBoards(w, (u, m, r) => { // front + back
    const segs = (u > win[0] && u < win[1]) ? [[H, win[2]], [win[3], H + WH]] : (u > door[0] && u < door[1]) ? [[door[3], H + WH]] : [[H, H + WH]];
    for (const [y0, y1] of segs) B.add(m, bx(P.plank - 0.012, y1 - y0, 0.03, u, (y0 + y1) / 2, zf + 0.015 * (r - 0.5)));
    B.add(m, bx(P.plank - 0.012, WH, 0.03, u, H + WH / 2, -d / 2)); });
  wallBoards(d, (u, m) => { for (const x of [-w / 2, w / 2]) B.add(m, bx(0.03, WH, P.plank - 0.012, x, H + WH / 2, u)); });
  for (const [x, z] of [[-w / 2, zf], [w / 2, zf], [-w / 2, -d / 2], [w / 2, -d / 2]]) B.add(trim, bx(0.07, WH + 0.04, 0.07, x, H + WH / 2, z));
  for (const z of [zf + 0.02, -d / 2 - 0.02]) B.add(trim, bx(w + 0.06, 0.05, 0.03, 0, H + WH - 0.03, z), bx(w + 0.06, 0.05, 0.03, 0, H + 0.04, z));
  // window: frame, cross mullion, warm lit pane, shutter propped open above on a stick
  { const [x0, x1, y0, y1] = win, cx = (x0 + x1) / 2, cy2 = (y0 + y1) / 2;
    B.add(trim, bx(x1 - x0 + 0.08, 0.04, 0.05, cx, y0, zf + 0.02), bx(x1 - x0 + 0.08, 0.04, 0.05, cx, y1, zf + 0.02), bx(0.04, y1 - y0, 0.05, x0, cy2, zf + 0.02), bx(0.04, y1 - y0, 0.05, x1, cy2, zf + 0.02));
    B.add(trim, bx(0.02, y1 - y0, 0.03, cx, cy2, zf + 0.0), bx(x1 - x0, 0.02, 0.03, cx, cy2, zf));
    B.add(lit, bx(x1 - x0, y1 - y0, 0.01, cx, cy2, zf - 0.06));
    { const sh = []; for (let i = 0; i < 4; i++) sh.push(bx(0.145, 0.44, 0.02, x0 - 0.02 + (i + 0.5) * 0.165, -0.22, 0)); sh.push(bx(0.62, 0.04, 0.03, cx, -0.08, 0.02), bx(0.62, 0.04, 0.03, cx, -0.36, 0.02)); const g = merge(sh); g.translate(-cx, 0, 0); g.rotateX(-1.0); g.translate(cx, y1 + 0.03, zf + 0.04); B.add(plankB, g); }
    B.add(trim, rod([x0 + 0.05, y0 + 0.02, zf + 0.03], [x0 + 0.05, y1 - 0.15, zf + 0.37], 0.008, 4)); }
  // door: dark recess + a half-open plank door
  { const [x0, x1, , y1] = door; B.add(trim, bx(x1 - x0, y1 - H, 0.01, (x0 + x1) / 2, (H + y1) / 2, zf - 0.08));
  }
  { const dg = []; for (let i = 0; i < 3; i++) dg.push(bx(0.16, door[3] - H - 0.02, 0.025, 0.08 + i * 0.165, (H + door[3]) / 2, 0)); const g = merge(dg); g.rotateY(-1.1); g.translate(door[0], 0, zf + 0.02); B.add(plankA, g); }
  // gable roof (ridge along x), corrugated tin strips with some rusty sheets, bargeboards, ridge cap
  const RY = H + WH + P.pitch, run = d / 2 + P.over + 0.08, slope = Math.atan2(P.pitch, d / 2), L = run / Math.cos(slope);
  for (const s of [-1, 1]) { let i = 0;
    for (let x = -w / 2 - P.over; x < w / 2 + P.over - 0.01; x += 0.09, i++) { const hi = i % 2 ? 0.012 : 0; const m = (R() < 0.06 ? rust : i % 2 ? roofA : roofB);
      const g = bx(0.095, 0.02, L, 0, 0, 0); g.translate(0, hi, s * L / 2); g.rotateX(s * slope); g.translate(x + 0.045, RY + 0.01, 0); B.add(m, g); }
    for (const x of [-w / 2 - P.over - 0.01, w / 2 + P.over + 0.01]) { const g = bx(0.035, 0.12, L + 0.04, 0, -0.04, s * L / 2); g.rotateX(s * slope); g.translate(x, RY, 0); B.add(trim, g); }
    const eave = bx(w + 2 * P.over + 0.04, 0.06, 0.03, 0, -0.03, s * L); eave.rotateX(s * slope); eave.translate(0, RY, 0); B.add(trim, eave);
    // gable triangle infill
    const tri = new THREE.Shape([new THREE.Vector2(-d / 2, 0), new THREE.Vector2(d / 2, 0), new THREE.Vector2(0, P.pitch)]); const tg = new THREE.ExtrudeGeometry(tri, { depth: 0.03, bevelEnabled: false }); tg.rotateY(Math.PI / 2); tg.translate(s * w / 2 - 0.015, H + WH, 0); B.add(plankB, tg); }
  B.add(roofA, cy(0.05, 0.05, w + 2 * P.over + 0.04, 0, RY + 0.035, 0, 8, 0, 0, Math.PI / 2));
  // porch railing + ladder
  for (const x of [-w / 2, -w / 4 + 0.05, w / 4, w / 2]) B.add(post, cy(0.025, 0.025, 0.62, x, H + 0.31, zp - 0.02, 5));
  B.add(post, bx(w + 0.02, 0.04, 0.05, 0, H + 0.6, zp - 0.02), bx(w + 0.02, 0.025, 0.03, 0, H + 0.32, zp - 0.02));
  for (const x of [-w / 2, w / 2]) B.add(post, bx(0.04, 0.04, PO, x, H + 0.6, zf + PO / 2));
  { const lx = 0.55, lz = zp + 0.02, foot = 0.55; for (const dx of [-0.17, 0.17]) B.add(post, rod([lx + dx, -0.25, lz + foot], [lx + dx, H + 0.05, lz], 0.022, 5));
    for (let k = 1; k < 6; k++) { const t = k / 6; B.add(plankB, bx(0.36, 0.025, 0.05, lx, -0.25 + t * (H + 0.3), lz + foot * (1 - t))); } }
  // porch props: foam buoys, a rope coil, a basket, oysters drying on the rail
  for (let i = 0; i < 4; i++) B.add(foam, cy(0.06, 0.06, 0.16, -w / 2 + 0.22 + (i % 2) * 0.14, H + 0.08 + Math.floor(i / 2) * 0.12, zf + 0.22, 10, Math.PI / 2, 0, 0));
  B.add(rope, place(new THREE.TorusGeometry(0.1, 0.025, 5, 14), -0.05, H + 0.04, zf + 0.35, Math.PI / 2));
  B.add(basket, cy(0.12, 0.09, 0.18, w / 2 - 0.3, H + 0.11, zf + 0.3, 10), ring(0.12, 0.012, w / 2 - 0.3, H + 0.2, zf + 0.3), ring(0.105, 0.01, w / 2 - 0.3, H + 0.08, zf + 0.3));
  B.build(G);
  // a red pennant on a bamboo pole at the roof corner (sways)
  const flag = new THREE.Group(); flag.position.set(w / 2 + 0.1, RY - 0.2, -d / 2); G.add(flag);
  flag.add(new THREE.Mesh(bamboo([0, 0, 0], [0, 1.1, 0], 0.018, { seed: 4 }), solid(W, '#c9a46a', '#a9824c')));
  const pen = new THREE.Mesh(card([[0, 0], [0.42, -0.07], [0, -0.16]], 0.006), paperMat(W, { color: '#c0392b', color2: '#a8301f', trans: 0.7 })); pen.position.set(0, 1.08, 0); flag.add(pen);
  return { group: G, flag: pen };
}

// ---------------------------------------------------------------- 膠筏 PVC-pipe raft with cabin, 長尾 outboard and the oyster farmer
// Origin at the waterline, bow toward +x.
export const RAFT = { len: 3.0, pipes: 8, gap: 0.135, r: 0.062, seed: 7 };
export function raft(W, o = {}) {
  const P = { ...RAFT, ...o }, R = rng(P.seed), B = bucket(), G = new THREE.Group();
  const pipeW = solid(W, '#eef0ec', '#dde2df'), pipeB = solid(W, '#3a78b0', '#2f679c'), pipeIn = solid(W, '#3b3f44', '#2c3034');
  const timber = solid(W, '#9a7348', '#82603b', { grain: 1.6 }), rope = solid(W, '#d8c49a', '#c0a878'), post = solid(W, '#a57d4e', '#8a663e');
  const tarp = solid(W, '#d6d2c4', '#c3bfb0', { mottle: 5 }), crateB = solid(W, '#2f5f9a', '#2a548a'), crateY = solid(W, '#e3b23c', '#d29e2e');
  const oyster = solid(W, '#cfc6b6', '#9d9384', { mottle: 9 }), eng = solid(W, '#c43d2a', '#a83324'), engD = solid(W, '#2b2a2e', '#3a393e'), metal = solid(W, '#8c9096', '#a3a7ac');
  const zs = (i) => (i - (P.pipes - 1) / 2) * P.gap, x0 = -P.len / 2, xb = P.len / 2 - 0.35;
  for (let i = 0; i < P.pipes; i++) { const z = zs(i); const m = i % 3 === 1 ? pipeB : pipeW;
    B.add(m, tube([[x0, 0, z], [xb - 0.4, 0, z], [xb, 0.03, z], [xb + 0.25, 0.09, z], [xb + 0.4, 0.17, z]], P.r, 20, 9));
    B.add(pipeIn, cy(P.r * 0.82, P.r * 0.82, 0.006, x0 - 0.002, 0, z, 10, 0, 0, Math.PI / 2)); }
  // cross beams lashed to the pipes
  const W2 = P.pipes * P.gap + 0.1;
  for (const x of [x0 + 0.12, -0.45, 0.4, xb - 0.05]) { B.add(timber, bx(0.09, 0.07, W2, x, P.r + 0.035, 0)); for (let i = 0; i < P.pipes; i += 2) B.add(rope, lashing(x, P.r * 0.6, zs(i) + P.gap / 2, 0.045, { axis: 'x', n: 2, w: 0.02 })); }
  // deck boards over the stern half
  for (let x = x0 + 0.05; x < -0.35; x += 0.13) B.add(R() > 0.5 ? timber : post, bx(0.11, 0.025, W2 - 0.1, x, P.r + 0.085, (R() - 0.5) * 0.02));
  // cabin: four posts, rails, a tarp roof bowed over battens
  const cx0 = x0 + 0.15, cx1 = -0.55, ch = 1.62, cz = W2 / 2 - 0.08;
  for (const x of [cx0, cx1]) for (const z of [-cz, cz]) B.add(post, cy(0.022, 0.025, ch, x, P.r + 0.1 + ch / 2, z, 6));
  for (const z of [-cz, cz]) B.add(post, bx(cx1 - cx0 + 0.1, 0.035, 0.035, (cx0 + cx1) / 2, P.r + 0.1 + ch, z), bx(cx1 - cx0, 0.025, 0.025, (cx0 + cx1) / 2, P.r + 0.55, z));
  for (let k = 0; k <= 4; k++) { const x = cx0 - 0.1 + k * (cx1 - cx0 + 0.2) / 4; B.add(post, bx(0.025, 0.025, 2 * cz + 0.22, x, P.r + 0.12 + ch + 0.03, 0)); }
  for (let k = 0; k < 8; k++) { const a = -0.56 + (k + 0.5) * 0.14, z = Math.sin(a) * (cz + 0.3) * 1.0, y = Math.cos(a) * 0.12; B.add(tarp, bx(cx1 - cx0 + 0.26, 0.012, 0.13, (cx0 + cx1) / 2, P.r + 0.04 + ch + y, z, a)); }
  // 長尾 outboard: transom bracket, engine, long shaft trailing aft into the water, tiller
  { const ex = x0 - 0.12, ey = P.r + 0.32; B.add(timber, bx(0.1, 0.25, 0.3, x0 + 0.02, P.r + 0.16, 0));
    B.add(eng, bx(0.3, 0.2, 0.24, ex, ey + 0.05, 0), sph(0.15, 0.06, 0.12, ex, ey + 0.16, 0)); B.add(engD, bx(0.26, 0.12, 0.2, ex, ey - 0.1, 0), cy(0.03, 0.03, 0.05, ex + 0.14, ey + 0.1, 0.06, 8));
    B.add(metal, rod([ex - 0.05, ey - 0.12, 0], [ex - 1.15, -0.3, 0], 0.022, 6), rod([ex + 0.05, ey + 0.04, 0], [ex + 0.62, ey + 0.2, 0.05], 0.016, 5));
    B.add(engD, rod([ex + 0.55, ey + 0.18, 0.05], [ex + 0.72, ey + 0.23, 0.06], 0.025, 6)); }
  // cargo: crates of oysters, a stack of shell strings
  for (const [x, z, m, h] of [[-0.15, -0.18, crateB, 0], [-0.15, 0.2, crateY, 0], [-0.17, 0.0, crateB, 0.21]]) { const y = P.r + 0.2 + h;
    B.add(m, bx(0.34, 0.03, 0.3, x, y - 0.1, z)); for (const s of [-1, 1]) { B.add(m, bx(0.34, 0.2, 0.02, x, y, z + s * 0.14), bx(0.02, 0.2, 0.3, x + s * 0.16, y, z)); }
    for (let k = 0; k < 9; k++) B.add(oyster, sph(0.055, 0.025, 0.045, x + (k % 3 - 1) * 0.09 + (R() - 0.5) * 0.03, y + 0.07 + R() * 0.03, z + (Math.floor(k / 3) - 1) * 0.08, 6, 4)); }
  B.build(G);
  // the oyster farmer (a paper figure): boots, green waders, faded shirt, towel, 斗笠, holding a bamboo pole
  const F = new THREE.Group(); F.position.set(0.72, P.r + 0.07, 0.02); G.add(F); const FB = bucket();
  const boots = solid(W, '#26292c', '#33363a'), waders = solid(W, '#4f6b4a', '#5f7d56', { mottle: 6 }), shirt = solid(W, '#c7b9a0', '#b4a68c', { mottle: 6 }), skin = solid(W, '#c48a62', '#b47a55'), towel = solid(W, '#e9e3d6', '#d9d0bf'), hatM = solid(W, '#dcc596', '#c9ad78', { grain: 2.2 }), hatT = solid(W, '#8a6a44', '#7a5c3a');
  for (const z of [-0.08, 0.08]) { FB.add(boots, cy(0.055, 0.06, 0.36, 0, 0.18, z, 8), bx(0.16, 0.05, 0.1, 0.04, 0.025, z)); FB.add(waders, cy(0.065, 0.06, 0.42, 0, 0.56, z * 0.9, 8)); }
  FB.add(waders, cy(0.13, 0.12, 0.38, 0, 0.92, 0, 10), bx(0.05, 0.32, 0.03, 0.08, 1.08, -0.07), bx(0.05, 0.32, 0.03, 0.08, 1.08, 0.07));
  FB.add(shirt, cy(0.12, 0.13, 0.3, 0, 1.16, 0, 10), sph(0.12, 0.06, 0.15, 0, 1.31, 0));
  FB.add(shirt, rod([0, 1.27, -0.15], [0.18, 1.05, -0.2], 0.04, 6), rod([0.18, 1.05, -0.2], [0.33, 1.12, -0.06], 0.035, 6), rod([0, 1.27, 0.15], [0.16, 1.1, 0.18], 0.04, 6), rod([0.16, 1.1, 0.18], [0.36, 1.2, 0.04], 0.035, 6));
  FB.add(skin, sph(0.04, 0.035, 0.04, 0.34, 1.12, -0.05), sph(0.04, 0.035, 0.04, 0.37, 1.2, 0.03), cy(0.04, 0.045, 0.07, 0, 1.37, 0, 8), sph(0.085, 0.1, 0.085, 0.01, 1.47, 0));
  FB.add(towel, cy(0.075, 0.095, 0.05, 0, 1.36, 0, 10), bx(0.02, 0.12, 0.06, -0.07, 1.31, 0.04));
  FB.add(hatM, cy(0.015, 0.29, 0.13, 0, 1.6, 0, 18)); FB.add(hatT, ring(0.29, 0.008, 0, 1.535, 0), ring(0.16, 0.006, 0, 1.6, 0), cy(0.02, 0.02, 0.02, 0, 1.67, 0, 6));
  FB.add(solid(W, '#c9a46a', '#a9824c'), bamboo([0.75, 2.2, -0.35], [-0.25, -0.5, 0.25], 0.022, { seed: 9, seg: 0.6 }));
  FB.build(F);
  return { group: G, farmer: F };
}

// ---------------------------------------------------------------- 蚵棚 oyster racks
// one hanging string of oyster shells (top at y=0, hangs to -len): a cord with 6 ruffled shell clusters
export function oysterString(len = 0.6, seed = 1) {
  const R = rng(seed), parts = [rod([0, 0, 0], [0, -len, 0], 0.006, 4)];
  for (let k = 0; k < 7; k++) { const y = -0.06 - k * (len - 0.08) / 6.5; for (let j = 0; j < 3; j++) {
    const g = new THREE.IcosahedronGeometry(1, 0); g.scale(0.05 + R() * 0.02, 0.04 + R() * 0.015, 0.022); g.rotateY(R() * Math.PI); g.rotateZ((R() - 0.5) * 1.2); g.translate((R() - 0.5) * 0.03, y + (R() - 0.5) * 0.025, (R() - 0.5) * 0.03); parts.push(g); } }
  return merge(parts);
}
// rack frames along rows [{x0,x1,z}]; returns a group + the string positions (for instancing the strings)
export function oysterRacks(W, rows, { seed = 5, H = 1.0 } = {}) {
  const R = rng(seed), B = bucket(), G = new THREE.Group(), strings = [];
  const bam = solid(W, '#c9a46a', '#a07c48', { grain: 1.6 }), bamD = solid(W, '#a8875a', '#8c6d44'), rope = solid(W, '#e2d2a8', '#c8b486');
  rows.forEach(({ x0, x1, z }, ri) => {
    for (let x = x0; x <= x1 + 0.01; x += 1.1) { const xx = x + (R() - 0.5) * 0.15, h = H + 0.15 + R() * 0.35; B.add(R() > 0.3 ? bam : bamD, bamboo([xx, -0.15, z + (R() - 0.5) * 0.1], [xx + (R() - 0.5) * 0.06, h, z], 0.035, { seed: ri * 50 + x * 3 + 1, seg: 0.45 }));
      B.add(rope, lashing(xx, H, z, 0.04, { n: 2 })); }
    B.add(bam, bamboo([x0 - 0.2, H, z], [x1 + 0.2, H + 0.02, z], 0.028, { seed: ri + 70, seg: 0.6 }), bamboo([x0 - 0.2, H - 0.32, z + 0.02], [x1 + 0.2, H - 0.3, z + 0.02], 0.02, { seed: ri + 80, seg: 0.6 }));
    for (let x = x0; x <= x1; x += 0.24) strings.push([x + 0.05 + (R() - 0.5) * 0.04, H - 0.02, z + (R() - 0.5) * 0.05, 0.48 + R() * 0.3, R() * 6.28]); });
  B.build(G); return { group: G, strings };
}

// ---------------------------------------------------------------- station signboard: bamboo post with nodes, a framed board hung on cords
// adds a frame + crossbar + cords into the label group (so it scales with the label)
export function frameSign(W, L, { w = 1.5, h = 0.62 } = {}) {
  const B = bucket(); const wood = solid(W, '#6b4a2e', '#80593a'), cane = solid(W, '#c9a46a', '#a9824c'), cord = solid(W, '#3a2c22');
  const t = 0.05, z = -0.012;
  B.add(wood, bx(w + 2 * t, t, 0.04, 0, h / 2 + t / 2, z), bx(w + 2 * t, t, 0.04, 0, -h / 2 - t / 2, z), bx(t, h, 0.04, -w / 2 - t / 2, 0, z), bx(t, h, 0.04, w / 2 + t / 2, 0, z));
  B.add(wood, bx(w + 0.04, h + 0.04, 0.012, 0, 0, -0.03));
  B.add(cane, bamboo([-w / 2 - 0.25, h / 2 + 0.36, -0.02], [w / 2 + 0.25, h / 2 + 0.36, -0.02], 0.03, { seed: 3, seg: 0.5 }));
  for (const s of [-1, 1]) { B.add(cord, rod([s * (w / 2 - 0.1), h / 2 + t, -0.01], [s * (w / 2 - 0.25), h / 2 + 0.36, -0.02], 0.007, 4)); B.add(wood, cy(0.018, 0.018, 0.02, s * (w / 2 - 0.1), h / 2 + t * 0.5, 0.012, 6, Math.PI / 2)); }
  B.build(L.group); return L;
}

// ---------------------------------------------------------------- folding camp table (slatted top, X legs) — top surface at y = h
export function foldTable(W, { w = 1.15, d = 0.62, h = 0.76, seed = 2 } = {}) {
  const R = rng(seed), B = bucket(), G = new THREE.Group();
  const slatA = solid(W, '#c79a62', '#b4854f', { grain: 1.8 }), slatB = solid(W, '#d6ab72', '#c0945c', { grain: 1.8 }), frame = solid(W, '#5a4430', '#6b5238'), metal = solid(W, '#8d9196', '#a2a6ab');
  const n = 7; for (let i = 0; i < n; i++) B.add(R() > 0.5 ? slatA : slatB, bx(w, 0.025, d / n - 0.012, 0, h - 0.0125, -d / 2 + (i + 0.5) * d / n));
  for (const s of [-1, 1]) { B.add(frame, bx(w + 0.02, 0.05, 0.03, 0, h - 0.05, s * (d / 2 - 0.02))); B.add(frame, bx(0.03, 0.05, d, s * (w / 2 - 0.08), h - 0.05, 0)); }
  for (const s of [-1, 1]) { const x = s * (w / 2 - 0.12); B.add(metal, rod([x - 0.05 * s, 0, -d / 2 + 0.04], [x, h - 0.07, d / 2 - 0.05], 0.014, 6), rod([x - 0.05 * s, 0, d / 2 - 0.04], [x, h - 0.07, -d / 2 + 0.05], 0.014, 6), cy(0.02, 0.02, 0.03, x - 0.025 * s, (h - 0.07) / 2, 0, 8, Math.PI / 2));
    for (const z of [-d / 2 + 0.04, d / 2 - 0.04]) B.add(frame, cy(0.022, 0.022, 0.02, x - 0.05 * s, 0.01, z, 8)); }
  B.add(metal, rod([-w / 2 + 0.12, 0.2, 0], [w / 2 - 0.12, 0.2, 0], 0.01, 5));
  return B.build(G);
}

// ---------------------------------------------------------------- 黑面琵鷺 (black-faced spoonbill), facing +x
// Cut-paper body (lathe), layered scalloped wing coverts on the flanks, black spatula bill + black face mask, pale-yellow
// breeding plumes, long black legs. Flight: neck straight, legs trailing; wings in two hinged parts (arm + fingered hand).
export const SPOONBILL = { body: 0.26, girth: 0.095, neck: 0.028, bill: 0.23, spoon: 0.07, leg: 0.36, armSpan: 0.42, handSpan: 0.5, chord: 0.2, fingers: 7, seed: 4 };
function spoonGeo(len, w) {
  // top-view spatula (thin) + a vertical profile card, so it reads both from above and from the side
  const top0 = card([[0, -0.012], [len * 0.62, -0.009], [len * 0.8, -w / 2], [len * 0.97, -w * 0.34], [len * 1.01, 0], [len * 0.97, w * 0.34], [len * 0.8, w / 2], [len * 0.62, 0.009], [0, 0.012]], 0.008); top0.rotateX(Math.PI / 2 - 0.55); const top = top0;
  const side = card([[0, -0.014], [len * 0.65, -0.007], [len * 0.85, -0.014], [len * 1.01, -0.006], [len * 0.95, 0.008], [len * 0.65, 0.006], [0, 0.016]], 0.012);
  return merge([top, side]);
}
// one rounded feather card, base at origin, pointing toward -x (length l, width w)
function featherCard(l, w, d = 0.004) {
  const pts = [[0, -w * 0.3], [-l * 0.75, -w / 2]]; for (let i = 1; i < 6; i++) { const a = -Math.PI / 2 + (i / 6) * Math.PI; pts.push([-l * 0.75 - Math.cos(a) * l * 0.25, Math.sin(a) * w / 2]); }
  pts.push([-l * 0.75, w / 2], [0, w * 0.3]); return card(pts, d); }
function birdBody(P, R, { tilt = -0.12, y = 0.46, flight = false } = {}) {
  const L = P.body, g = P.girth * (flight ? 0.78 : 1), prof = [];
  const steps = [[-1.15, 0], [-1.0, 0.25], [-0.7, 0.62], [-0.3, 0.95], [0.1, 1], [0.45, 0.85], [0.75, 0.55], [0.95, 0.25], [1.0, 0]];
  for (const [u, r] of steps) prof.push(new THREE.Vector2(r * g, u * L));
  const b = new THREE.LatheGeometry(prof, 14); b.rotateZ(-Math.PI / 2); b.scale(1, flight ? 0.85 : 1.08, 0.9);
  const parts = [b], rAt = (u) => { for (let i = 1; i < steps.length; i++) if (u <= steps[i][0]) { const [u0, r0] = steps[i - 1], [u1, r1] = steps[i]; return g * (r0 + (r1 - r0) * (u - u0) / (u1 - u0)); } return 0; };
  // a coat of overlapping cut-paper contour feathers (rows run tail-ward over the back, flanks and folded wing)
  const sy = flight ? 0.85 : 1.08, Q = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1), N = new THREE.Vector3(), rows = flight ? 6 : 9;
  for (let r = 0; r < rows; r++) { const u = 0.62 - r * (flight ? 0.27 : 0.2), rr = rAt(u); if (rr <= 0.01) continue; const nA = flight ? 5 : 7;
    for (let k = 0; k < nA; k++) { const th = -1.75 + (k + (r % 2) * 0.5) * (3.5 / (nA - 0.5)); const yy = Math.cos(th) * rr * sy, zz = Math.sin(th) * rr * 0.9;
      const fl = (flight ? 0.11 : 0.12 + r * 0.012) * (0.9 + R() * 0.2), fw = rr * 0.75 + 0.012, f = featherCard(fl, fw);
      f.rotateY(0.1); N.set(0, Math.cos(th), Math.sin(th)).normalize(); Q.setFromUnitVectors(Z, N); f.applyQuaternion(Q); f.translate(u * L, yy * 1.04, zz * 1.04); parts.push(f); } }
  const body = merge(parts); body.rotateZ(tilt); body.translate(0, y, 0); return body;
}
export function spoonbill(pose = 'feed', o = {}) {
  const P = { ...SPOONBILL, ...o }, R = rng(P.seed + (pose === 'feed' ? 0 : 9)), white = [birdBody(P, R)], black = [], plume = [];
  let neck, head, ang;
  if (pose === 'feed') { neck = [[0.18, 0.5, 0], [0.3, 0.47, 0], [0.37, 0.33, 0], [0.39, 0.2, 0]]; head = [0.395, 0.17, 0]; ang = -1.3; }
  else { neck = [[0.17, 0.52, 0], [0.26, 0.64, 0], [0.24, 0.76, 0], [0.3, 0.83, 0]]; head = [0.33, 0.83, 0]; ang = -0.35; }
  white.push(tube(neck, P.neck, 10, 7), sph(0.05, 0.043, 0.04, ...head));
  // black face: mask wraps the front of the head to the bill base
  const mx = head[0] + Math.cos(ang) * 0.028, my = head[1] + Math.sin(ang) * 0.028;
  { const m = sph(0.045, 0.03, 0.042, 0, 0, 0); m.rotateZ(ang); m.translate(mx, my, 0); black.push(m); }
  const b = spoonGeo(P.bill, P.spoon); b.rotateZ(ang); b.translate(mx + Math.cos(ang) * 0.015, my + Math.sin(ang) * 0.015, 0); black.push(b);
  // breeding plumes (pale yellow cut strips) at the back of the head
  for (let k = 0; k < 5; k++) { const c = card([[0, -0.006], [-0.09 - k * 0.01, 0.004], [0, 0.008]], 0.004); c.rotateZ(Math.PI * 0.15 + (k - 2) * 0.12 + (pose === 'feed' ? -1.0 : 0)); c.rotateY((k - 2) * 0.25); c.translate(head[0] - 0.035, head[1] + 0.02, 0); plume.push(c); }
  // long black legs with an ankle joint and toes
  for (const z of [-0.04, 0.04]) { const kx = 0.02, ky = 0.5 - P.leg * 0.55; black.push(rod([0.01, 0.42, z], [kx + 0.02, ky, z * 1.2], 0.011), rod([kx + 0.02, ky, z * 1.2], [0.0, 0.0, z * 1.4], 0.009));
    for (const a of [-0.5, 0, 0.5]) black.push(rod([0, 0.003, z * 1.4], [Math.cos(a) * 0.06, 0.003, z * 1.4 + Math.sin(a) * 0.05], 0.005, 4)); }
  return { white: merge(white), black: merge(black), plume: merge(plume) };
}
export function spoonbillFly(o = {}) {
  const P = { ...SPOONBILL, ...o }, R = rng(P.seed + 31);
  const white = [birdBody(P, R, { tilt: 0, y: 0, flight: true }), tube([[0.2, 0.01, 0], [0.34, 0.03, 0], [0.48, 0.035, 0]], P.neck * 0.85, 8, 7), sph(0.048, 0.04, 0.038, 0.5, 0.035, 0)];
  // tail fan
  for (let k = -2; k <= 2; k++) { const c = card([[0, -0.02], [-0.12, -0.03], [-0.13, 0.0], [-0.12, 0.03], [0, 0.02]], 0.004); c.rotateX(Math.PI / 2); c.rotateY(k * 0.18); c.translate(-0.26, 0.005, 0); white.push(c); }
  const black = [sph(0.042, 0.028, 0.04, 0.53, 0.035, 0)]; const b = spoonGeo(P.bill * 0.95, P.spoon * 0.95); b.rotateZ(-0.1); b.translate(0.545, 0.03, 0); black.push(b);
  for (const z of [-0.025, 0.025]) black.push(rod([-0.1, -0.04, z], [-0.42, -0.05, z * 1.3], 0.009), rod([-0.42, -0.05, z * 1.3], [-0.47, -0.055, z * 1.6], 0.005));
  const plume = []; for (let k = 0; k < 4; k++) { const c = card([[0, -0.005], [-0.1, 0.002 + k * 0.006], [0, 0.007]], 0.004); c.rotateY((k - 1.5) * 0.2); c.translate(0.47, 0.06, 0); plume.push(c); }
  // wings, built in xy (y = span), then laid into xz extending +z (R) / -z (L). Arm: broad with a scalloped trailing edge
  // and a covert row on top; hand: tapered with separated primary "fingers".
  const arm = () => { const S = P.armSpan, parts = [card([[0.06, 0], [0.065, S], [0.0, S], [-0.01, 0]], 0.008)]; const n = 10;
    for (let i = 0; i < n; i++) { const y = (i + 0.5) * S / n, f = featherCard(P.chord * (0.95 + 0.1 * Math.sin(i)), S / n * 1.9); f.rotateZ(0.06 - i * 0.012); f.translate(0.02, y, (i % 2) * 0.002); parts.push(f); }
    for (const side of [1, -1]) for (let i = 0; i < 8; i++) { const y = (i + 0.5) * S / 8, f = featherCard(P.chord * 0.5, S / 8 * 1.7); f.translate(0.055, y, side * 0.006); parts.push(f); }
    const g = merge(parts); g.rotateX(Math.PI / 2); return g; };
  const hand = () => { const S = P.handSpan, n = P.fingers, parts = [card([[0.06, 0], [0.03, S * 0.45], [-0.02, S * 0.45], [-0.01, 0]], 0.008)];
    for (let i = 0; i < 6; i++) { const f = featherCard(P.chord * (0.9 - i * 0.05), 0.07); f.rotateZ(0.05 - i * 0.04); f.translate(0.02, (i + 0.5) * S * 0.07, 0.002 * (i % 2)); parts.push(f); }
    for (let i = 0; i < n; i++) { const t = i / (n - 1), len = S * (0.62 + 0.28 * Math.sin(Math.PI * (0.35 + t * 0.55))), f = featherCard(len, 0.05 + 0.012 * (1 - t));
      f.rotateZ(-Math.PI / 2 + 0.05 - (1 - t) * 0.85); f.translate(0.03 - t * 0.02 - (1 - t) * 0.05, S * (0.3 + t * 0.12), 0.003 * (i % 2)); parts.push(f); }
    for (const side of [1, -1]) for (let i = 0; i < 5; i++) { const f = featherCard(P.chord * 0.45, 0.07); f.rotateZ(-0.2 * i); f.translate(0.05, (i + 0.5) * S * 0.08, side * 0.006); parts.push(f); }
    const g = merge(parts); g.rotateX(Math.PI / 2); return g; };
  const mirror = (g) => { const c = g.clone(); c.scale(1, 1, -1); return c; };
  const a = arm(), h = hand();
  return { white: merge(white), black: merge(black), plume: merge(plume), armR: a, armL: mirror(a), handR: h, handL: mirror(h), armSpan: P.armSpan };
}

// ---------------------------------------------------------------- tea: a clipped tea-bush row segment (camellia hedge)
// a loaf with a flattened, clipped top, a skirt of cut leaves, and pale new-flush buds on top; centred, length along x
export function teaBushGeo({ len = 0.72, w = 0.62, h = 0.5, seed = 2, lod = 0 } = {}) {   // lod 1: far-hillside version (~1/5 the triangles)
  const R = rng(seed), parts = [];
  const core = lod > 1 ? new THREE.SphereGeometry(1, 6, 3, 0, Math.PI * 2, 0, Math.PI * 0.62) : lod ? new THREE.SphereGeometry(1, 7, 4, 0, Math.PI * 2, 0, Math.PI * 0.62) : new THREE.SphereGeometry(1, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.62); const P = core.getAttribute('position');
  for (let i = 0; i < P.count; i++) { let y = P.getY(i); y = Math.min(y, 0.82) * 1.1; P.setY(i, y); } core.scale(len / 2, h, w / 2); core.translate(0, -0.05, 0); core.computeVertexNormals(); parts.push(core);
  const NL = lod > 1 ? 0 : lod ? 5 : 14;   // lod 2: the far rim — just the clipped dome
  for (let i = 0; i < NL; i++) { const a = (i / NL) * Math.PI * 2 + R() * 0.2; const lf = card([[0, -0.03], [0.1, -0.02], [0.14, 0], [0.1, 0.025], [0, 0.03]], 0.004);
    lf.rotateZ(-0.5 - R() * 0.4); lf.rotateY(-a); lf.translate(Math.cos(a) * len * 0.46, h * 0.18 + R() * 0.08, Math.sin(a) * w * 0.44); parts.push(lf); }
  return merge(parts);
}
export function teaBudGeo({ len = 0.72, w = 0.62, h = 0.5, seed = 3 } = {}) {
  const R = rng(seed), parts = [];
  for (let i = 0; i < 7; i++) { const lf = card([[0, -0.02], [0.05, -0.012], [0.075, 0.004], [0.05, 0.016], [0, 0.02]], 0.004); lf.rotateZ(1.0 + R() * 0.5); lf.rotateY(R() * 6.28);
    lf.translate((R() - 0.5) * len * 0.8, h * 0.84 - 0.04, (R() - 0.5) * w * 0.6); parts.push(lf); }
  return merge(parts);
}
// a field stone for terrace walls (flattened, faceted)
export function stoneGeo(seed = 1) { const R = rng(seed), g = new THREE.IcosahedronGeometry(1, 0), P = g.getAttribute('position'); for (let i = 0; i < P.count; i++) P.setXYZ(i, P.getX(i) * (0.9 + R() * 0.2), P.getY(i) * (0.85 + R() * 0.3), P.getZ(i)); g.scale(1, 0.55, 0.6); g.computeVertexNormals(); return g; }

// ---------------------------------------------------------------- a tile-roof slope: rows of overlapping clay tile strips with scalloped ends
// local frame: x along the ridge (width w), the slope runs from the ridge (z=0,y=0) down to the eave (z=+run, y=-drop).
export function tileSlope({ w = 7, run = 2.75, drop = 0.95, rows = 9, tile = 0.22, upturn = 0.12, seed = 1 } = {}) {
  const R = rng(seed), rowsA = [], rowsB = [], caps = [], L = Math.hypot(run, drop), sl = Math.atan2(drop, run), step = L / rows;
  for (let r = 0; r < rows; r++) { const n = Math.round(w / tile), pts = [[-w / 2, step * 0.55], [w / 2, step * 0.55]];
    for (let i = n; i >= 0; i--) { const x = -w / 2 + i * tile; pts.push([x, -step * 0.6]); if (i > 0) pts.push([x - tile / 2, -step * 0.6 - 0.03]); }
    const g = card(pts, 0.03); g.rotateX(-Math.PI / 2); // lies in xz; +y of the card → -z
    g.rotateX(-0.06); g.translate(0, 0.02, step * (r + 0.6)); (r % 2 ? rowsA : rowsB).push(g);
  }
  // 筒瓦 ribs (round cover tiles) every other tile column
  for (const x of [-w / 2 + 0.03, w / 2 - 0.03]) { const c = new THREE.CylinderGeometry(0.035, 0.035, L, 6, 1, true, Math.PI / 2, Math.PI); c.rotateX(Math.PI / 2); c.translate(x, 0.045, L / 2); caps.push(c); }
  const fin = (arr) => { const g = merge(arr); g.rotateX(sl); // tilt down toward +z
    // turn the eave corners up a little (Taiwanese roof curve)
    const P = g.getAttribute('position'); for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i); const e = Math.pow(Math.abs(x) / (w / 2), 4) * Math.pow(Math.max(z, 0) / run, 2); P.setY(i, P.getY(i) + upturn * e); } g.computeVertexNormals(); return g; };
  return { a: fin(rowsA), b: fin(rowsB), ribs: fin(caps), L, slope: sl };
}

// ---------------------------------------------------------------- paper lantern (燈籠): ribbed lathe body, caps, tassel
export function lanternGeo({ r = 0.2, h = 0.5, ribs = 7 } = {}) {
  const prof = []; for (let i = 0; i <= 16; i++) { const t = i / 16, y = (t - 0.5) * h; prof.push(new THREE.Vector2(r * (0.42 + 0.58 * Math.sin(Math.PI * t)) * (1 + 0.025 * Math.cos(t * Math.PI * ribs * 2)), y)); }
  const body = new THREE.LatheGeometry(prof, 18);
  const hoops = []; for (let i = 1; i < ribs; i++) { const t = i / ribs, y = (t - 0.5) * h, rr = r * (0.42 + 0.58 * Math.sin(Math.PI * t)) + 0.004; hoops.push(ring(rr, 0.0035, 0, y, 0)); }
  const tassel = []; for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI * 2; tassel.push(rod([Math.cos(a) * 0.008, -h / 2 - 0.12, Math.sin(a) * 0.008], [Math.cos(a) * 0.03, -h / 2 - 0.3, Math.sin(a) * 0.03], 0.004, 3)); }
  tassel.push(rod([0, -h / 2 - 0.03, 0], [0, -h / 2 - 0.13, 0], 0.006, 4), sph(0.018, 0.022, 0.018, 0, -h / 2 - 0.12, 0, 8, 6));
  return { body, hoops: merge(hoops), tassel: merge(tassel) };
}
