// Props for the 阿里山 scenes (forest.js / rail.js): Japanese-era wooden stations, the 林鐵 train, a switch stand,
// mossy rocks, bird's-nest ferns, a split-rail fence, the 帝雉, the cabinet in the hollow tree.
// Every prop is a parametric function (params object + seed) built from many small parts that are merged per
// material (one draw call per material per prop). Reference sheets: art-src/ref/alishan/*.png.
import * as THREE from 'three';
import { rng } from '@engine/engine/util.js';
import { paperMat, card, merge, V3 } from './paper.js';

// ---------------------------------------------------------------- build helpers
const EU = new THREE.Euler(), M4 = new THREE.Matrix4(), VA = new THREE.Vector3(), VB = new THREE.Vector3(), UP = new THREE.Vector3();
export function box(w, h, d, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const g = new THREE.BoxGeometry(w, h, d); if (rx || ry || rz) g.applyMatrix4(M4.makeRotationFromEuler(EU.set(rx, ry, rz))); g.translate(x, y, z); return g;
}
// a box of cross-section t1×t2 from point a to point b (t2 roughly along `up`)
export function beam(a, b, t1, t2, up = [0, 1, 0]) {
  VA.set(...a); VB.set(...b); const L = VA.distanceTo(VB); const g = new THREE.BoxGeometry(t1, t2, L);
  M4.lookAt(VA, VB, UP.set(...up)); g.applyMatrix4(M4); g.translate((VA.x + VB.x) / 2, (VA.y + VB.y) / 2, (VA.z + VB.z) / 2); return g;
}
export function cyl(r0, r1, h, x, y, z, seg = 8, rx = 0, ry = 0, rz = 0) { const g = new THREE.CylinderGeometry(r0, r1, h, seg); if (rx || ry || rz) g.applyMatrix4(M4.makeRotationFromEuler(EU.set(rx, ry, rz))); g.translate(x, y, z); return g; }
// split an extruded card into its caps (group 0) and its cut sides (group 1), so a baked/merged card can use a SOLID
// colour material on the caps and a cream edge material on the sides (paperMat's own edge test only works un-baked)
export function splitCard(g) {
  const pos = g.getAttribute('position'), nor = g.getAttribute('normal'), uv = g.getAttribute('uv'), out = [[], []];
  for (const gr of g.groups) { const ng = new THREE.BufferGeometry(), sl = (a, n) => new THREE.BufferAttribute(a.array.slice(gr.start * n, (gr.start + gr.count) * n), n);
    ng.setAttribute('position', sl(pos, 3)); ng.setAttribute('normal', sl(nor, 3)); ng.setAttribute('uv', sl(uv, 2)); out[Math.min(gr.materialIndex, 1)].push(ng); }
  return { caps: out[0].length ? merge(out[0]) : null, sides: out[1].length ? merge(out[1]) : null };
}
// parts bucketed per material; build() merges each bucket into one mesh
export function kit() {
  const L = new Map();
  const K = {
    add(m, ...gs) { if (!L.has(m)) L.set(m, []); L.get(m).push(...gs); return K; },
    card(m, edge, ...gs) { for (const g of gs) { const { caps, sides } = splitCard(g); if (caps) K.add(m, caps); if (sides) K.add(edge, sides); } return K; },
    xform(m4) { for (const gs of L.values()) for (const g of gs) g.applyMatrix4(m4); return K; },
    into(K2) { for (const [m, gs] of L) K2.add(m, ...gs); return K2; },
    build(parent = new THREE.Group()) { for (const [m, gs] of L) { const mesh = new THREE.Mesh(merge(gs), m); parent.add(mesh); } return parent; },
  };
  return K;
}
const MC = new WeakMap();
// shared materials (one set per paperWorld)
export function alishanMats(W) {
  if (MC.has(W)) return MC.get(W);
  const s = (o) => paperMat(W, { solid: true, ...o });
  const M = {
    trim: s({ color: '#dcbd86', color2: '#c9a56c', trans: 0.15, mottle: 4, grain: 1.4 }),          // cream cypress trim (cut-edge look)
    trimC: paperMat(W, { color: '#dcbd86', color2: '#c9a56c', trans: 0.15, mottle: 4 }),
    roof: s({ color: '#55514d', color2: '#69635d', trans: 0.08, mottle: 3.5 }),
    edge: s({ color: '#e9dfc8', color2: '#f3ecdc', trans: 0.3, mottle: 2, grain: 0.6 }),
    roofS: s({ color: '#46423f', color2: '#55504b', trans: 0.05, mottle: 4 }),
    stone: s({ color: '#8d8a84', color2: '#a9a49a', trans: 0.05, mottle: 5 }),
    stoneS: s({ color: '#5e5b56', color2: '#6c6862', trans: 0.02, mottle: 6 }),
    deck: s({ color: '#8f8574', color2: '#9a8f7c', trans: 0.02, mottle: 2.5 }),
    deck2: s({ color: '#b9ab90', color2: '#c9bca0', trans: 0.02, mottle: 3 }),
    pane: s({ color: '#f7d898', color2: '#ffe9b8', trans: 0.9, emit: '#ffb25a', emitK: 0.42, mottle: 3 }),
    dark: s({ color: '#3a2419', color2: '#4a2e1e', trans: 0.05, emit: '#ff9a40', emitK: 0.05 }),
    iron: s({ color: '#2c2a2a', color2: '#3b3734', trans: 0.02, mottle: 3 }),
    brass: s({ color: '#d4a548', color2: '#e8c068', trans: 0, gold: 0, mottle: 3 }),
    bulb: new THREE.MeshBasicMaterial({ color: V3('#ffd79a', 3.2) }),
    wood: s({ color: '#8a6440', color2: '#a57a4e', trans: 0.08, mottle: 5, grain: 1.6 }),
    red: s({ color: '#b3302a', color2: '#c4402f', trans: 0.15, mottle: 3 }),
    cream: s({ color: '#efe3c4', color2: '#e5d6b2', trans: 0.2, mottle: 3 }),
    glass: s({ color: '#26394a', color2: '#33506a', trans: 0.1, emit: '#ffcf8a', emitK: 0.06 }),
    grey: s({ color: '#77787a', color2: '#8a8a88', trans: 0.05, mottle: 3 }),
    moss: s({ color: '#46682a', color2: '#6a8c38', trans: 0.3, mottle: 6 }),
    mossC: s({ color: '#5b8a30', color2: '#8fb04a', trans: 0.45, mottle: 5 }),
  };
  MC.set(W, M); return M;
}

// ---------------------------------------------------------------- shingle slope: rows of scallop-edged cut strips
// built with the ridge at the origin, the slope going down toward +z at pitch a; rows overlap like real shingles
function shingleSlope(K, mat, edgeMat, { w, L, a, rows = 9, tw = 0.11, seed = 1 }) {
  const R = rng(seed), step = L / rows, rowH = step * 1.55;
  const ga = [];
  for (let i = 0; i < rows; i++) {
    const pts = [[-w / 2, 0], [w / 2, 0], [w / 2, -rowH]];
    const off = (i % 2) * tw * 0.5; let x = w / 2;
    const xs = []; for (let xx = w / 2 - off; xx > -w / 2; xx -= tw) xs.push(xx);
    for (const x1 of xs) { const x0 = Math.max(x1 - tw, -w / 2), xr = Math.min(x1, w / 2), dep = 0.032 * (0.8 + R() * 0.4);
      for (let k = 0; k <= 4; k++) { const t = k / 4, xx = xr + (x0 - xr) * t; pts.push([xx, -rowH - dep * Math.sin(Math.PI * t) + (k === 0 || k === 4 ? 0.006 : 0)]); } x = x0; }
    pts.push([-w / 2, -rowH]);
    const g = card(pts, 0.016); g.translate(0, -i * step, (rows - i) * 0.011 + 0.014); ga.push(g);
  }
  for (const x of ga) { x.applyMatrix4(M4.makeRotationX(a - Math.PI / 2)); K.card(mat, edgeMat, x); }
}
// a gable roof whose ridge runs along x: span z∈[z0,z1], eave line y = yE at the walls, rise to the ridge, overhangs ox/oz
function gableRoof(K, M, { w, z0, z1, yE, rise, ox = 0.2, oz = 0.2, seed = 1, ribs = true }) {
  const zc = (z0 + z1) / 2, hs = (z1 - z0) / 2, a = Math.atan2(rise, hs), L = (hs + oz) / Math.cos(a), yR = yE + rise, W2 = w + ox * 2;
  for (const side of [1, -1]) { const k = kit(); shingleSlope(k, M.roof, M.edge, { w: W2, L, a, seed: seed * 7 + side }); if (side < 0) k.xform(M4.makeRotationY(Math.PI)); k.xform(M4.makeTranslation(0, yR + 0.01, zc)); k.into(K); }
  // under-board (so the roof isn't see-through between rows) + fascia + bargeboards
  for (const side of [1, -1]) {
    const ez = zc + side * (hs + oz), ey = yR - (hs + oz) * Math.tan(a);
    const ug = new THREE.PlaneGeometry(W2, L); ug.applyMatrix4(M4.makeRotationX(-Math.PI / 2 + side * a)); ug.translate(0, (yR + ey) / 2 - 0.012, (zc + ez) / 2); K.add(M.roofS, ug);
    K.add(M.trim, box(W2 + 0.02, 0.075, 0.03, 0, ey - 0.025, ez + side * 0.006));                                   // fascia
    for (let x = -W2 / 2 + 0.1; x < W2 / 2 - 0.05; x += 0.17) K.add(M.trimS ?? M.trim, beam([x, ey - 0.04, ez - side * 0.25], [x, ey - 0.045, ez - side * 0.02], 0.03, 0.04, [0, 1, 0]));   // rafter tails
    for (const xs of [-1, 1]) K.add(M.trim, beam([xs * (W2 / 2 + 0.012), yR + 0.03, zc], [xs * (W2 / 2 + 0.012), ey - 0.035, ez + side * 0.01], 0.03, 0.1, [0, 1, 0]));   // bargeboard
  }
  // ridge: a capped beam with end blocks (鬼瓦) and cream ribs
  K.add(M.roofS, box(W2 + 0.06, 0.07, 0.11, 0, yR + 0.045, zc), box(W2 + 0.08, 0.035, 0.07, 0, yR + 0.095, zc));
  for (const xs of [-1, 1]) K.add(M.roofS, box(0.07, 0.17, 0.15, xs * (W2 / 2 + 0.05), yR + 0.08, zc));
  if (ribs) for (let x = -W2 / 2 + 0.3; x < W2 / 2 - 0.2; x += 0.42) K.add(M.trim, box(0.025, 0.02, 0.13, x, yR + 0.115, zc));
  return { a, yR, L };
}

// ---------------------------------------------------------------- a Japanese-era wooden 林鐵 station
// origin: ground, centre of the building's front edge region; the platform faces +z. Returns { group, sign: {x,y,z} }.
export const STATION = { w: 2.1, depth: 1.0, plat: 0.7, h: 1.0, plinth: 0.22, rise: 0.5, wall: '#6e2a22', wall2: '#7c3326', accent: '#5d7fa8', seed: 1, chimney: false, ticket: false, bench: true };
export function station(W, opts = {}) {
  const P = { ...STATION, ...opts }, R = rng(P.seed), M = alishanMats(W);
  const wallM = paperMat(W, { color: P.wall, color2: P.wall2, trans: 0.08, mottle: 3.5, grain: 1.6, solid: true });
  const wallC = paperMat(W, { color: P.wall, color2: P.wall2, trans: 0.08, mottle: 3.5, grain: 1.6 });
  const battM = paperMat(W, { color: '#' + new THREE.Color(P.wall).multiplyScalar(0.6).getHexString(), color2: P.wall, trans: 0.05, mottle: 3, solid: true });
  const accM = paperMat(W, { color: P.accent, color2: P.accent, trans: 0.6, mottle: 3, solid: true });
  const K = kit(), G = new THREE.Group();
  const { w, h } = P, pl = P.plinth, zb = -P.depth + 0.15, zf = 0.15, zp = zf + P.plat, y0 = pl, yT = pl + h;
  const zc = (zb + zp) / 2, hs = (zp - zb) / 2, a = Math.atan2(P.rise, hs), roofAt = (z) => yT + P.rise - Math.abs(z - zc) * Math.tan(a);

  // ---- stone plinth + platform (cobble faces, coping strip)
  K.add(M.stoneS, box(w + 0.12, pl, zf - zb + 0.1, 0, pl / 2, (zb + zf) / 2));
  const PW = w + 1.0, pz0 = zf - 0.05, pz1 = zp + 0.32;
  K.add(M.deck, box(PW, pl - 0.03, pz1 - pz0, 0, (pl - 0.03) / 2, (pz0 + pz1) / 2));
  K.add(M.trim, box(PW + 0.02, 0.03, 0.09, 0, pl - 0.015, pz1 - 0.04));                                             // coping
  for (let z = zf + 0.03; z < pz1 - 0.1; z += 0.27) for (let x = -PW / 2 + 0.02 + ((Math.round(z * 10) % 2) ? 0.17 : 0); x < PW / 2 - 0.05; x += 0.34) { const x1 = Math.min(x + 0.32, PW / 2 - 0.02); K.add(M.deck2, box(x1 - Math.max(x, -PW / 2 + 0.02), 0.012, 0.25, (x1 + Math.max(x, -PW / 2 + 0.02)) / 2, pl - 0.024, z + 0.125)); }
  const cob = []; const cobble = (cx, cy, cw, ch) => { const n = 5 + Math.floor(R() * 3), pts = [], ph = R() * 6; for (let i = 0; i < n; i++) { const t = (i / n) * Math.PI * 2 + ph + (R() - 0.5) * 0.5; pts.push([Math.cos(t) * cw / 2 * (0.82 + R() * 0.25), Math.sin(t) * ch / 2 * (0.8 + R() * 0.3)]); } const g = card(pts, 0.014); g.translate(cx, cy, 0); return g; };
  for (let row = 0; row < 3; row++) for (let x = -PW / 2 + 0.06 + (row % 2) * 0.05; x < PW / 2 - 0.04; x += 0.1 + R() * 0.04) { const g = cobble(x, 0.04 + row * 0.062, 0.09 + R() * 0.04, 0.058); g.translate(0, 0, pz1 + 0.007); cob.push(g); }
  for (const xs of [-1, 1]) for (let row = 0; row < 3; row++) for (let z = pz0 + 0.06 + (row % 2) * 0.05; z < pz1 - 0.04; z += 0.1 + R() * 0.04) { const g = cobble(0, 0.04 + row * 0.062, 0.09 + R() * 0.04, 0.058); g.rotateY(Math.PI / 2); g.translate(xs * (PW / 2 + 0.007), 0, z); cob.push(g); }
  for (let row = 0; row < 3; row++) for (let x = -w / 2 + 0.05 + (row % 2) * 0.05; x < w / 2; x += 0.1 + R() * 0.04) { const g = cobble(x, 0.04 + row * 0.062, 0.09 + R() * 0.04, 0.058); g.translate(0, 0, zb - 0.057); cob.push(g); }
  K.card(M.stone, M.edge, ...cob);

  // ---- walls: board-and-batten over a solid core; wainscot rail, frieze, corner posts
  const fH = roofAt(zf) - y0 - 0.02;                                                                                 // the front wall rises to the roof
  K.add(wallM, box(w, h, 0.04, 0, y0 + h / 2, zb), box(w, fH, 0.04, 0, y0 + fH / 2, zf));
  for (const xs of [-1, 1]) K.add(wallM, box(0.04, h, zf - zb, xs * w / 2, y0 + h / 2, (zb + zf) / 2));
  for (let x = -w / 2 + 0.07; x < w / 2 - 0.03; x += 0.125) K.add(battM, box(0.024, h, 0.016, x, y0 + h / 2, zb - 0.026), box(0.024, fH, 0.016, x, y0 + fH / 2, zf + 0.026));
  for (const xs of [-1, 1]) for (let z = zb + 0.07; z < zf - 0.03; z += 0.125) K.add(battM, box(0.016, h, 0.024, xs * (w / 2 + 0.026), y0 + h / 2, z));
  for (const yy of [y0 + 0.3, yT - 0.05]) { K.add(battM, box(w + 0.07, 0.035, 0.03, 0, yy, zb - 0.035)); for (const xs of [-1, 1]) K.add(battM, box(0.03, 0.035, zf - zb + 0.07, xs * (w / 2 + 0.035), yy, (zb + zf) / 2)); }
  K.add(battM, box(w + 0.07, 0.035, 0.03, 0, y0 + 0.3, zf + 0.035), box(w + 0.07, 0.05, 0.03, 0, y0 + fH - 0.03, zf + 0.035));
  for (const xs of [-1, 1]) for (const zz of [zb, zf]) K.add(battM, box(0.075, xs && zz === zf ? fH : h, 0.075, xs * w / 2, y0 + (zz === zf ? fH : h) / 2, zz));

  // ---- windows (cream frames, sill, drip cap, lit tissue panes with mullions) and the sliding door
  const window_ = (x, y, z, ww, wh, face) => {                                                                       // face: 'z' (front/back) or 'x'
    const k = kit(), t = 0.035;
    k.add(M.pane, box(ww, wh, 0.01, 0, 0, 0));
    for (const i of [1, 2]) k.add(battM, box(0.012, wh, 0.016, -ww / 2 + ww * i / 3, 0, 0.008), box(ww, 0.012, 0.016, 0, -wh / 2 + wh * i / 3, 0.008));
    k.add(M.trim, box(ww + t * 2, t, 0.03, 0, wh / 2 + t / 2, 0.012), box(ww + t * 2, t, 0.03, 0, -wh / 2 - t / 2, 0.012), box(t, wh, 0.03, -ww / 2 - t / 2, 0, 0.012), box(t, wh, 0.03, ww / 2 + t / 2, 0, 0.012));
    k.add(M.trim, box(ww + 0.12, 0.025, 0.07, 0, -wh / 2 - t - 0.01, 0.03), box(ww + 0.12, 0.03, 0.06, 0, wh / 2 + t + 0.02, 0.025));
    if (face === 'x') k.xform(M4.makeRotationY(x > 0 ? Math.PI / 2 : -Math.PI / 2)); else if (z < 0) k.xform(M4.makeRotationY(Math.PI));
    k.xform(M4.makeTranslation(x, y, z)); k.into(K);
  };
  const ww = 0.42, wh = 0.42, wy = y0 + 0.4 + wh / 2;
  for (const xs of [-1, 1]) window_(xs * (w / 2 - 0.4), wy, zf + 0.036, ww, wh, 'z');
  if (w > 2.15) for (const xs of [-1, 1]) window_(xs * (w / 2 - 0.88), wy, zf + 0.036, 0.3, wh, 'z');
  for (const xs of [-1, 1]) window_(xs * (w / 2 + 0.036), wy, (zb + zf) / 2, 0.36, wh, 'x');
  window_(-w / 4, wy, zb - 0.036, 0.36, wh, 'z'); window_(w / 4, wy, zb - 0.036, 0.36, wh, 'z');
  { const dw = 0.5, dh = 0.74, dz = zf + 0.03;
    K.add(M.dark, box(dw, dh, 0.012, 0, y0 + dh / 2, dz));
    // one leaf closed (left), one slid open: a glazed lattice leaf of dark wood
    const leaf = (x) => { K.add(battM, box(dw / 2, dh, 0.018, x, y0 + dh / 2, dz + 0.012)); K.add(M.pane, box(dw / 2 - 0.06, dh * 0.42, 0.01, x, y0 + dh * 0.7, dz + 0.023));
      K.add(battM, box(0.01, dh * 0.42, 0.014, x, y0 + dh * 0.7, dz + 0.03), box(dw / 2 - 0.06, 0.01, 0.014, x, y0 + dh * 0.7, dz + 0.03)); };
    leaf(-dw / 4); leaf(dw / 4 + dw * 0.42);
    K.add(M.trim, box(dw + 0.08, 0.04, 0.04, 0, y0 + dh + 0.02, dz + 0.01), box(0.04, dh, 0.04, -dw / 2 - 0.02, y0 + dh / 2, dz + 0.01), box(0.04, dh, 0.04, dw / 2 + 0.02, y0 + dh / 2, dz + 0.01));
    // noren in the station's colour (three slit panels) — tells the three stations apart at a glance
    for (let i = 0; i < 3; i++) K.add(accM, box(dw / 3 - 0.012, 0.22, 0.006, -dw / 3 + i * dw / 3, y0 + dh - 0.11, dz + 0.04));
    if (P.ticket) window_(dw / 2 + 0.25, y0 + 0.55, zf + 0.036, 0.2, 0.2, 'z'); }

  // ---- roof (spans building + platform), gable boards with a louvred vent, tie beams
  const roof = gableRoof(K, M, { w, z0: zb, z1: zp, yE: yT, rise: P.rise, ox: 0.2, oz: 0.2, seed: P.seed });
  for (const xs of [-1, 1]) { const g = card([[-hs, 0], [hs, 0], [0, P.rise]], 0.02); g.rotateY(Math.PI / 2); g.translate(xs * w / 2, yT, zc); K.card(wallM, M.edge, g);
    for (let z = zb + 0.07; z < zp; z += 0.125) { const hh = roofAt(z) - yT - 0.03; if (hh > 0.03) K.add(battM, box(0.016, hh, 0.024, xs * (w / 2 + 0.018), yT + hh / 2, z)); }
    K.add(M.trim, box(0.04, 0.06, zp - zb + 0.1, xs * (w / 2 + 0.03), yT, zc));
    const vy = yT + P.rise * 0.45; K.add(M.trim, box(0.03, 0.2, 0.17, xs * (w / 2 + 0.03), vy, zc)); for (let i = 0; i < 4; i++) K.add(battM, box(0.02, 0.018, 0.13, xs * (w / 2 + 0.05), vy - 0.07 + i * 0.045, zc));
    // gable-end knee braces (cream) under the bargeboards
    for (const zz of [zb - 0.02, zp]) K.add(M.trim, beam([xs * (w / 2 + 0.03), yT - 0.22, zz], [xs * (w / 2 + 0.17), yT - 0.02, zz], 0.03, 0.03, [0, 0, 1]));
  }
  // ---- platform posts (on stone footings), eave beam, knee braces, tie beams back to the wall
  const nP = w > 2.15 ? 5 : 4; const pxs = []; for (let i = 0; i < nP; i++) pxs.push(-w / 2 + (w * i) / (nP - 1));
  const yB = roofAt(zp) - 0.06;
  for (const x of pxs) {
    K.add(M.stoneS, box(0.11, 0.07, 0.11, x, pl + 0.035, zp));
    K.add(battM, box(0.06, yB - pl, 0.06, x, (yB + pl) / 2 + 0.03, zp));
    for (const dx of [-1, 1]) if (Math.abs(x + dx * 0.2) <= w / 2 + 0.01) K.add(M.trim, beam([x + dx * 0.025, yB - 0.24, zp], [x + dx * 0.2, yB - 0.02, zp], 0.028, 0.03, [0, 0, 1]));
    K.add(M.trim, beam([x, yB - 0.02, zp], [x, roofAt(zf + 0.02) - 0.04, zf + 0.04], 0.035, 0.05));
    K.add(M.trim, beam([x, yB - 0.2, zp - 0.025], [x, yB - 0.03, zp - 0.2], 0.026, 0.026, [1, 0, 0]));
  }
  K.add(battM, box(w + 0.12, 0.07, 0.07, 0, yB, zp));
  // back eave brackets
  for (let x = -w / 2 + 0.25; x < w / 2; x += 0.55) K.add(M.trim, beam([x, yT - 0.22, zb - 0.03], [x, roofAt(zb - 0.16) - 0.03, zb - 0.16], 0.028, 0.028, [1, 0, 0]));

  // ---- hanging lamp under the eave, a bench, a chimney pipe; the name-board's hanging cords
  const lamp = (x, z) => { const top = roofAt(z) - 0.04; K.add(M.iron, box(0.008, top - (yB - 0.18), 0.008, x, (top + yB - 0.18) / 2, z)); K.add(M.iron, cyl(0.002, 0.075, 0.05, x, yB - 0.2, z, 10)); K.add(M.bulb, new THREE.SphereGeometry(0.026, 8, 6).translate(x, yB - 0.235, z)); };
  lamp(w / 2 - 0.25, zp - 0.12); lamp(-w / 2 + 0.25, zp - 0.12);
  if (P.bench) { const bx = -w / 2 + 0.55; K.add(M.wood, box(0.5, 0.025, 0.11, bx, pl + 0.15, zf + 0.15), box(0.5, 0.09, 0.02, bx, pl + 0.22, zf + 0.09)); for (const dx of [-0.21, 0.21]) K.add(M.wood, box(0.025, 0.15, 0.1, bx + dx, pl + 0.075, zf + 0.15)); }
  if (P.chimney) { const cx = w / 2 - 0.4, cz = zb + 0.2; K.add(M.iron, cyl(0.035, 0.035, 0.5, cx, roofAt(cz) + 0.2, cz, 8), cyl(0.07, 0.05, 0.04, cx, roofAt(cz) + 0.46, cz, 8)); }
  const sign = { x: 0, y: yB - 0.28, z: zp + 0.075 };
  for (const dx of [-0.32, 0.32]) K.add(M.iron, box(0.006, 0.14, 0.006, dx, yB - 0.08, zp + 0.075));
  K.build(G);
  return { group: G, sign, P };
}

// ---------------------------------------------------------------- the 林鐵 train: a red diesel + red/cream coaches
// built in the train's local frame: x along the track (front = +x), y up from the rail-top, z across. x0 = front of the car.
export function trainCar(W, K, { x0 = 0, L = 1.7, loco = false, rt = 0.056, G = 0.45, seed = 1 } = {}) {
  const M = alishanMats(W), y0 = rt + 0.2, H = 0.62, D = 0.66, xm = x0 - L / 2;
  const rf = paperMat(W, { color: '#5e5f62', color2: '#6f7072', trans: 0.05, mottle: 3, solid: true });
  // body: red lower, cream belt, red window band, grey arched roof
  K.add(M.red, box(L, 0.26, D, xm, y0 + 0.13, 0), box(L, 0.24, D - 0.01, xm, y0 + 0.43, 0));
  K.add(M.cream, box(L + 0.004, 0.06, D + 0.006, xm, y0 + 0.29, 0), box(L + 0.004, 0.025, D + 0.006, xm, y0 + 0.04, 0));
  const arc = new THREE.CylinderGeometry(D / 2 + 0.02, D / 2 + 0.02, L + 0.04, 16, 1, false, 0, Math.PI); arc.rotateZ(Math.PI / 2); arc.scale(1, 0.28, 1); arc.translate(xm, y0 + H - 0.07, 0); K.add(rf, arc);
  K.add(rf, box(L + 0.04, 0.03, D + 0.04, xm, y0 + H - 0.075, 0));
  // windows with cream frames on both sides; doors near the ends
  const nw = loco ? 2 : 6, x1 = x0 - (loco ? 0.55 : 0.28), x2 = x0 - L + 0.28;
  for (let i = 0; i < nw; i++) { const x = nw === 1 ? (x1 + x2) / 2 : x1 + (x2 - x1) * (i / (nw - 1)), ww = loco ? 0.26 : 0.16;
    for (const zs of [-1, 1]) { K.add(M.cream, box(ww + 0.03, 0.2, 0.01, x, y0 + 0.44, zs * (D / 2 + 0.003))); K.add(M.glass, box(ww, 0.165, 0.01, x, y0 + 0.445, zs * (D / 2 + 0.008))); K.add(M.cream, box(0.008, 0.165, 0.012, x, y0 + 0.445, zs * (D / 2 + 0.01))); } }
  if (!loco) for (const xd of [x0 - 0.1, x0 - L + 0.1]) for (const zs of [-1, 1]) { K.add(M.cream, box(0.12, 0.5, 0.008, xd, y0 + 0.27, zs * (D / 2 + 0.003))); K.add(M.red, box(0.1, 0.48, 0.01, xd, y0 + 0.27, zs * (D / 2 + 0.006))); K.add(M.glass, box(0.06, 0.13, 0.01, xd, y0 + 0.43, zs * (D / 2 + 0.012))); }
  // roof vents
  if (!loco) for (let i = 0; i < 4; i++) K.add(rf, box(0.1, 0.035, 0.12, x0 - L * (0.2 + i * 0.2), y0 + H + 0.01, 0));
  // gangway / ends
  for (const xe of [x0, x0 - L]) { K.add(M.iron, box(0.06, 0.04, 0.12, xe + (xe === x0 ? 0.04 : -0.04), y0 - 0.02, 0)); }
  if (!loco) K.add(M.iron, box(0.05, 0.42, 0.34, x0 + 0.02, y0 + 0.3, 0), box(0.05, 0.42, 0.34, x0 - L - 0.02, y0 + 0.3, 0));
  // under-frame + bogies with wheels
  K.add(M.iron, box(L - 0.1, 0.05, D - 0.12, xm, y0 - 0.025, 0));
  for (const dx of [0.33, L - 0.33]) { const bx = x0 - dx;
    K.add(M.iron, box(0.46, 0.08, G + 0.1, bx, rt + 0.13, 0));
    for (const zs of [-1, 1]) { K.add(M.iron, box(0.5, 0.06, 0.02, bx, rt + 0.1, zs * (G / 2 + 0.05)));
      for (const wx of [-0.13, 0.13]) { K.add(M.iron, cyl(0.075, 0.075, 0.025, bx + wx, rt + 0.075, zs * (G / 2 + 0.02), 14, Math.PI / 2)); K.add(M.brass, cyl(0.022, 0.022, 0.03, bx + wx, rt + 0.075, zs * (G / 2 + 0.03), 8, Math.PI / 2)); } } }
  if (loco) {
    // the cab front: cream nose stripes (the 林鐵 V), a big front window pair, headlight, horn, handrails
    K.add(M.glass, box(0.012, 0.17, 0.22, x0 + 0.002, y0 + 0.45, -0.15), box(0.012, 0.17, 0.22, x0 + 0.002, y0 + 0.45, 0.15));
    K.add(M.cream, box(0.012, 0.2, 0.03, x0 + 0.003, y0 + 0.45, 0));
    K.add(M.iron, cyl(0.06, 0.06, 0.04, x0 + 0.02, y0 + 0.62, 0, 12, 0, 0, Math.PI / 2));
    K.add(M.bulb, new THREE.CylinderGeometry(0.045, 0.045, 0.01, 12).rotateZ(Math.PI / 2).translate(x0 + 0.042, y0 + 0.62, 0));
    for (const zs of [-1, 1]) K.add(M.bulb, new THREE.CylinderGeometry(0.022, 0.022, 0.01, 10).rotateZ(Math.PI / 2).translate(x0 + 0.008, y0 + 0.1, zs * 0.24));
    K.add(M.brass, cyl(0.012, 0.02, 0.09, x0 - 0.25, y0 + H + 0.06, 0.12, 8, 0, 0, Math.PI / 2));
    for (const zs of [-1, 1]) K.add(M.brass, box(0.006, 0.3, 0.006, x0 - 0.08, y0 + 0.3, zs * (D / 2 + 0.03)));
    K.add(M.iron, box(0.05, 0.08, D - 0.1, x0 + 0.03, y0 - 0.06, 0));
  }
}

// ---------------------------------------------------------------- a switch stand (轉轍器): stone block, iron upright,
// a lever (returned as `handle`, rotates about z) and a round target disc that turns with it (`disc`, rotates about y)
export function switchStand(W) {
  const M = alishanMats(W), G = new THREE.Group(), K = kit();
  K.add(M.stoneS, box(0.32, 0.1, 0.24, 0, 0.05, 0));
  K.add(M.iron, box(0.07, 0.36, 0.06, 0, 0.28, 0), box(0.16, 0.05, 0.1, 0, 0.12, 0), beam([0.06, 0.12, 0], [0.015, 0.36, 0], 0.025, 0.025, [0, 0, 1]));
  K.add(M.brass, box(0.5, 0.012, 0.012, 0.3, 0.06, 0.05));                                                          // the throw rod to the points
  K.build(G);
  const handle = new THREE.Group(); handle.position.set(0, 0.42, 0); G.add(handle);
  { const k = kit(); k.add(M.iron, box(0.025, 0.55, 0.025, 0, 0.18, 0), cyl(0.05, 0.05, 0.04, 0, 0, 0, 12, Math.PI / 2)); k.add(M.red, box(0.06, 0.13, 0.035, 0, 0.47, 0)); k.add(M.brass, cyl(0.022, 0.022, 0.07, 0, 0, 0, 8, Math.PI / 2)); k.add(M.iron, new THREE.SphereGeometry(0.055, 10, 8).translate(0, -0.12, 0)); k.build(handle); }
  const disc = new THREE.Group(); disc.position.set(0, 0.42, 0); G.add(disc);
  { const k = kit(); k.add(M.iron, cyl(0.01, 0.01, 0.22, 0, 0.1, 0, 6)); k.add(M.red, cyl(0.11, 0.11, 0.02, 0, 0.3, 0, 18, Math.PI / 2)); k.add(M.cream, box(0.17, 0.035, 0.024, 0, 0.3, 0)); k.add(M.brass, cyl(0.12, 0.12, 0.012, 0, 0.3, -0.006, 18, Math.PI / 2)); k.build(disc); }
  return { group: G, handle, disc };
}

// ---------------------------------------------------------------- a signal lamp post: iron post, hooded lamp box (lamp = given mesh)
export function signalPost(W, lampMesh, { h = 0.75 } = {}) {
  const M = alishanMats(W), G = new THREE.Group(), K = kit();
  K.add(M.stoneS, box(0.14, 0.06, 0.14, 0, 0.03, 0));
  K.add(M.iron, box(0.04, h, 0.04, 0, h / 2, 0), box(0.16, 0.18, 0.12, 0, h + 0.02, 0), box(0.2, 0.03, 0.16, 0, h + 0.125, 0.02));
  K.add(M.brass, box(0.17, 0.012, 0.13, 0, h - 0.065, 0));
  K.build(G); lampMesh.position.set(0, h + 0.02, 0.065); lampMesh.scale.set(0.9, 0.9, 0.5); G.add(lampMesh); return G;
}

// ---------------------------------------------------------------- split-rail fence along a polyline [[x,z],...]
export function fence(W, pts, { h = 0.42, every = 0.9, seed = 3 } = {}) {
  const M = alishanMats(W), R = rng(seed), K = kit();
  for (let i = 0; i < pts.length - 1; i++) { const [ax, az] = pts[i], [bx, bz] = pts[i + 1], L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / every));
    for (let j = 0; j <= n; j++) { if (j === 0 && i > 0) continue; const t = j / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t, ph = h * (0.95 + R() * 0.12);
      K.add(M.wood, box(0.05, ph, 0.05, x, ph / 2, z, 0, R(), (R() - 0.5) * 0.06)); }
    for (const [yy, d] of [[h * 0.45, 0.01], [h * 0.85, -0.01]]) K.add(M.wood, beam([ax, yy + (R() - 0.5) * 0.03, az + d], [bx, yy + (R() - 0.5) * 0.03, bz + d], 0.03, 0.035)); }
  return K.build();
}

// ---------------------------------------------------------------- a mossy rock: faceted grey stone with a moss cap
export function mossRockGeo({ r = 0.4, seed = 1, moss = 0.6 } = {}) {
  // displacement is a function of the vertex POSITION (icosahedra are non-indexed: random-per-vertex would tear the faces)
  const h = (x, y, z, k) => { const v = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719 + seed * 4.1 + k) * 43758.5453; return v - Math.floor(v); };
  const g = new THREE.IcosahedronGeometry(r, 1), p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 0.8 + h(x, y, z, 0) * 0.35; p.setXYZ(i, x * k * 1.25, Math.max(y * k * 0.7, -0.05 * r), z * k); }
  g.computeVertexNormals();
  const m = new THREE.IcosahedronGeometry(r * 0.8, 1), q = m.getAttribute('position'), top = r * 0.56;
  for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), z = q.getZ(i), k = 0.85 + h(x, y, z, 3) * 0.3; q.setXYZ(i, x * k * 1.25, top + y * 0.3 * k, z * k); }
  m.computeVertexNormals();
  return { rock: g, moss: m };
}

// ---------------------------------------------------------------- 山蘇 (bird's-nest fern): a rosette of long strap leaves
export function nestFernGeo({ n = 11, L = 0.7, seed = 4 } = {}) {
  const R = rng(seed), parts = [];
  for (let i = 0; i < n; i++) { const len = L * (0.7 + R() * 0.4), w = 0.07 * len / 0.7, k = 6, pts = [];
    for (let j = 0; j <= k; j++) { const t = j / k; pts.push([t * len, w * Math.sin(Math.PI * Math.pow(t, 0.7)) * (j === k ? 0 : 1)]); }
    for (let j = k; j >= 0; j--) { const t = j / k; pts.push([t * len, -w * Math.sin(Math.PI * Math.pow(t, 0.7)) * (j === k ? 0 : 1) - 0.004]); }
    const g = card(pts, 0.004); g.rotateX(-Math.PI / 2); g.rotateZ(0.7 + R() * 0.5); g.rotateY((i / n) * Math.PI * 2 + R() * 0.4); parts.push(g); }
  return merge(parts);
}

// ---------------------------------------------------------------- 帝雉 Mikado pheasant (folded paper). Faces +x. Returns {group, head, tail}
// ref (cypress.png): deep navy-blue body of scale-like feathers, a white wing bar, maroon-edged wing coverts, a red face,
// pale bill, grey legs, and a LONG tail of narrow feathers barred navy/white, carried low.
export const PHEASANT = { tailN: 5, tailL: 0.85, bar: 0.11, seed: 3 };
export function pheasant(W, opts = {}) {
  const P = { ...PHEASANT, ...opts }, R = rng(P.seed), G = new THREE.Group(), K = kit(), E = alishanMats(W).edge;
  const navy = paperMat(W, { color: '#121835', color2: '#1f2b5c', trans: 0.2, mottle: 4, solid: true, rim: 0.35 });
  const navyC = paperMat(W, { color: '#1d2756', color2: '#34468a', trans: 0.25, mottle: 4, rim: 0.4 , solid: true });
  const wht = paperMat(W, { color: '#f2ede2', trans: 0.4 , solid: true });
  const rd = paperMat(W, { color: '#d4241e', color2: '#e8402a', trans: 0.5 , solid: true });
  const maroon = paperMat(W, { color: '#5a2236', color2: '#6e2c44', trans: 0.25, mottle: 3 , solid: true });
  const grey = paperMat(W, { color: '#8a8a86', trans: 0.1, solid: true });
  const body = new THREE.IcosahedronGeometry(0.2, 1); body.scale(1.3, 0.85, 0.74); body.translate(0, 0.33, 0); K.add(navy, body);
  const breast = new THREE.IcosahedronGeometry(0.13, 1); breast.scale(1, 1.1, 0.95); breast.translate(0.15, 0.37, 0); K.add(navy, breast);
  const neck = new THREE.CylinderGeometry(0.05, 0.085, 0.2, 7); neck.rotateZ(-0.55); neck.translate(0.21, 0.44, 0); K.add(navy, neck);
  // scale-like contour feathers over the back (small navy cards with cream cut edges)
  for (let i = 0; i < 26; i++) { const u = R(), v = R() * 2 - 1, x = 0.18 - u * 0.4, z = v * 0.12; const g = card([[0, -0.035], [0.05, -0.03], [0.065, 0], [0.05, 0.03], [0, 0.035]], 0.004); g.rotateZ(Math.PI); g.rotateX(-Math.PI / 2 + v * 0.9); g.translate(x, 0.33 + 0.16 * Math.sqrt(Math.max(0, 1 - v * v)) * (1 - Math.abs(x) * 1.2), z); K.card(navyC, E, g); }
  // folded wing: maroon-edged coverts over navy flight feathers, a white bar
  for (const zs of [-1, 1]) {
    for (let i = 0; i < 5; i++) { const L = 0.24 - i * 0.02; const g = card([[0, -0.028], [L * 0.85, -0.022], [L, 0], [L * 0.85, 0.022], [0, 0.028]], 0.004); g.rotateZ(Math.PI + 0.18); g.translate(0.13 - i * 0.02, 0.41 - i * 0.026, zs * (0.142 + i * 0.003)); K.card(i < 2 ? maroon : navyC, E, g); }
    const b = card([[0, -0.014], [0.17, -0.01], [0.18, 0.012], [0, 0.014]], 0.004); b.rotateZ(Math.PI + 0.12); b.translate(0.15, 0.36, zs * 0.156); K.card(wht, E, b);
  }
  for (const zs of [-1, 1]) { K.add(grey, cyl(0.011, 0.009, 0.2, 0.03, 0.1, zs * 0.05, 5)); for (const ry of [-0.5, 0, 0.5]) K.add(grey, box(0.07, 0.008, 0.01, 0.06, 0.004, zs * 0.05, 0, ry, 0)); }
  K.build(G);
  const head = new THREE.Group(); head.position.set(0.28, 0.52, 0); G.add(head);
  { const k = kit(); k.add(navy, new THREE.IcosahedronGeometry(0.066, 1).scale(1.15, 1, 0.9)); for (const zs of [-1, 1]) { const f = card([[-0.01, -0.025], [0.05, -0.015], [0.055, 0.03], [0.0, 0.035]], 0.004); f.translate(0, -0.005, zs * 0.056); k.card(rd, E, f); }
    k.add(paperMat(W, { color: '#d8d0b8', solid: true }), cyl(0, 0.017, 0.06, 0.085, -0.008, 0, 5, 0, 0, -Math.PI / 2));
    k.add(new THREE.MeshBasicMaterial({ color: '#0b0b0c' }), new THREE.SphereGeometry(0.009, 6, 4).translate(0.035, 0.012, 0.059), new THREE.SphereGeometry(0.009, 6, 4).translate(0.035, 0.012, -0.059)); k.build(head); }
  // tail: narrow tapering feathers, navy with white bars, fanned a little, carried low and drooping
  const tail = new THREE.Group(); tail.position.set(-0.22, 0.36, 0); G.add(tail);
  { const k = kit(), n = P.tailN;
    for (let f = 0; f < n; f++) { const c = (f - (n - 1) / 2) / ((n - 1) / 2 || 1), Lf = P.tailL * (1 - Math.abs(c) * 0.35), w0 = 0.032, segs = Math.floor(Lf / P.bar);
      for (let i = 0; i < segs; i++) { const x0 = -i * P.bar, x1 = x0 - P.bar, wa = w0 * (1 - i / segs * 0.65), wb = w0 * (1 - (i + 1) / segs * 0.65);
        const navyPart = card([[x0, -wa], [x1 + 0.024, -wb], [x1 + 0.024, wb], [x0, wa]], 0.004), white = card([[x1 + 0.024, -wb], [x1, -wb * 0.9], [x1, wb * 0.9], [x1 + 0.024, wb]], 0.004);
        for (const g of [navyPart, white]) { g.rotateX(Math.PI / 2 - c * 0.5 - 0.5); g.rotateZ(-0.012 * i * i * 0.5); g.rotateY(c * 0.18); g.translate(0, 0.004 * f - Math.abs(c) * 0.01, 0); }
        k.card(navyC, E, navyPart); k.card(wht, E, white); }
      const tip = card([[-segs * P.bar, -w0 * 0.35], [-segs * P.bar - 0.05, 0], [-segs * P.bar, w0 * 0.35]], 0.004); tip.rotateX(Math.PI / 2 - c * 0.5 - 0.5); tip.rotateY(c * 0.18); k.card(navyC, E, tip); }
    k.build(tail); tail.rotation.z = 0.12; }
  return { group: G, head, tail };
}

// ---------------------------------------------------------------- a small wooden file cabinet (three drawers) — frame here, drawers by caller
export function cabinetFrame(W, { w = 0.62, h = 0.92, d = 0.42 } = {}) {
  const M = alishanMats(W), K = kit(), t = 0.035;
  const cab = paperMat(W, { color: '#a87a48', color2: '#bf8f58', trans: 0.08, mottle: 4, grain: 1.6, solid: true });
  K.add(cab, box(t, h, d, -w / 2 + t / 2, h / 2, 0), box(t, h, d, w / 2 - t / 2, h / 2, 0), box(w, t, d, 0, h - t / 2, 0), box(w, 0.06, d, 0, 0.03, 0), box(w, h, t, 0, h / 2, -d / 2 + t / 2));
  K.add(M.dark, box(w - 2 * t, h - 0.1, 0.01, 0, h / 2, -d / 2 + t + 0.006));
  K.add(cab, box(w + 0.05, 0.03, d + 0.04, 0, h + 0.015, 0.01));
  for (const y of [0.34, 0.62]) K.add(cab, box(w - 2 * t, 0.02, d - t, 0, y, 0.0));
  for (const xs of [-1, 1]) K.add(M.brass, box(0.035, 0.03, 0.03, xs * (w / 2 - 0.02), 0.015, d / 2 - 0.02));
  return K.build();
}
export function drawerGeo(W, { w = 0.54, h = 0.22, d = 0.4 } = {}) {
  const M = alishanMats(W), K = kit(), t = 0.02;
  const front = paperMat(W, { color: '#c99c63', color2: '#d8ae74', trans: 0.1, mottle: 4, grain: 1.6, solid: true });
  const side = paperMat(W, { color: '#e3cfa2', color2: '#d4bc8a', trans: 0.2, mottle: 3, solid: true });
  K.add(front, box(w, h, t, 0, 0, d / 2 + 0.02));
  K.add(side, box(t, h * 0.85, d, -w / 2 + t, -h * 0.05, 0.02), box(t, h * 0.85, d, w / 2 - t, -h * 0.05, 0.02), box(w - 2 * t, t, d, 0, -h / 2 + 0.02, 0.02), box(w - 2 * t, h * 0.8, t, 0, -h * 0.05, -d / 2 + 0.02));
  K.add(M.brass, box(w - 0.06, 0.008, 0.006, 0, h / 2 - 0.02, d / 2 + 0.032), box(w - 0.06, 0.008, 0.006, 0, -h / 2 + 0.02, d / 2 + 0.032));
  K.add(M.brass, cyl(0.007, 0.007, 0.09, 0, -0.045, d / 2 + 0.045, 6, 0, 0, Math.PI / 2), box(0.012, 0.012, 0.03, -0.045, -0.045, d / 2 + 0.035), box(0.012, 0.012, 0.03, 0.045, -0.045, d / 2 + 0.035));
  K.add(M.brass, box(0.12, 0.05, 0.006, 0, 0.045, d / 2 + 0.032));
  return K.build();
}
