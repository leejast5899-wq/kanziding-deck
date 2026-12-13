// Helpers shared by the two 阿里山 scenes (forest = S4 tools, rail = S5 MCP/connector).
//   trunkGeo     faceted 紅檜 trunk: fluted, tapered, buttress flare, optional arched hollow (cut-paper facets)
//   fernGeo      a 蕨 clump of serrated frond cards
//   trackGeo     rails + sleepers along a polyline [[x,z],...] at a given gauge
//   handcar      the paper hand-car (the TOOL): vermilion deck, gold trim, bamboo pump lever, a slot for a slip
//   tag          a paper slip / sign with in-world text (Traditional Chinese)
//   rays         noon god-rays as additive translucent tissue strips
// Every frame stays a pure function of beat state; no runtime randomness.
import * as THREE from 'three';
import { rng } from '@engine/engine/util.js';
import { NOISE } from '@engine/engine/glsl.js';
import { P3 } from './kit.js';
import { paperMat, card, merge, V3 } from './paper.js';
import { kit, box, beam, cyl, splitCard } from './props-alishan.js';

// ---------------------------------------------------------------- giant cypress trunk (non-indexed → flat paper facets)
// hole: { at: angle (0 = +z, +π/2 = +x), half: half-width angle, top: arch height }
export function trunkGeo({ r = 1, h = 30, seed = 1, flutes = 9, seg = 26, rows = 30, flare = 0.6, taper = 0.45, lean = 0, hole = null } = {}) {
  const R = rng(seed), ph = R() * 6.28, ph2 = R() * 6.28, ph3 = R() * 6.28;
  const P = (i, j) => {
    const th = (i / seg) * Math.PI * 2, y = h * Math.pow(j / rows, 2.1);
    const tp = 1 - taper * Math.min(1, y / h);
    const fl = 1 + flare * Math.exp(-y / 0.9) * (0.55 + 0.45 * Math.sin(5 * th + ph));
    const fu = 1 + 0.07 * Math.sin(flutes * th + ph2 + y * 0.08) + 0.035 * Math.sin(17 * th + ph3 + y * 0.3);
    const rr = r * tp * fl * fu;
    return [Math.sin(th) * rr + lean * y, y, Math.cos(th) * rr];
  };
  const pos = [], uv = [];
  const angD = (a, b) => { let d = a - b; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };
  for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) {
    if (hole) { const thc = ((i + 0.5) / seg) * Math.PI * 2, yc = h * Math.pow((j + 0.5) / rows, 2.1); const d = Math.abs(angD(thc, hole.at)) / hole.half; if (d < 1 && yc < hole.top * Math.sqrt(1 - d * d)) continue; }
    const a = P(i, j), b = P(i + 1, j), c = P(i + 1, j + 1), d = P(i, j + 1);
    pos.push(...a, ...b, ...c, ...a, ...c, ...d);
    const u0 = i / seg, u1 = (i + 1) / seg, v0 = j / rows, v1 = (j + 1) / rows;
    uv.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals(); g.computeBoundingSphere(); return g;
}
// loose bark strips peeling off a trunk (layered torn paper, ref art-src/ref/alishan/cypress.png): long ragged vertical strips
// laid over the trunk surface (radius follows trunkGeo's taper so they sit ON it), bottoms curling out a little.
// arc: [centre angle, half-width] restricts them to a sector (e.g. the lip over a hollow).
export function barkStrips({ r = 1, h = 6, n = 8, seed = 3, y0 = 0.5, taper = 0.45, H = 46, arc = null, out = 1.1, split = false } = {}) {
  const R = rng(seed), parts = [];
  for (let i = 0; i < n; i++) {
    const L = 0.9 + R() * h * 0.35, w = 0.09 + R() * 0.14, k = 10, pts = [];
    for (let j = 0; j <= k; j++) { const t = j / k; pts.push([w * (0.5 + (R() - 0.5) * 0.6) * (1 - t * 0.55), L * t]); }
    pts.push([0, L * (1.02 + R() * 0.05)]);
    for (let j = k; j >= 0; j--) { const t = j / k; pts.push([-w * (0.5 + (R() - 0.5) * 0.6) * (1 - t * 0.55), L * t + (j === 0 ? -0.05 - R() * 0.12 : 0)]); }
    const s = card(pts, 0.008);
    const th = arc ? arc[0] + (R() * 2 - 1) * arc[1] : R() * Math.PI * 2, y = y0 + R() * h * 0.6, rr = r * (1 - taper * Math.min(1, (y + L / 2) / H)) * (out + R() * 0.05);
    s.rotateX(-0.03 - R() * 0.06); s.rotateZ((R() - 0.5) * 0.08); s.translate(0, 0, rr); s.rotateY(th); s.translate(0, y, 0); parts.push(s);
  }
  if (split) { const sp = parts.map(splitCard); return { caps: merge(sp.map((x) => x.caps)), sides: merge(sp.map((x) => x.sides)) }; }
  return merge(parts);
}

// ---------------------------------------------------------------- fern clump
export function fernGeo({ n = 7, L = 0.8, seed = 9 } = {}) {
  const R = rng(seed), parts = [];
  for (let f = 0; f < n; f++) {
    const len = L * (0.7 + R() * 0.5), k = 9, pts = [[0, -0.012]];
    for (let i = 1; i <= k; i++) { const x = len * i / k, w = 0.13 * len * Math.pow(Math.sin(Math.PI * (i - 0.3) / k), 0.8); pts.push([x - len / k * 0.7, -w * 0.25], [x - len / k * 0.2, -w]); }
    pts.push([len * 1.04, 0]);
    for (let i = k; i >= 1; i--) { const x = len * i / k, w = 0.13 * len * Math.pow(Math.sin(Math.PI * (i - 0.3) / k), 0.8); pts.push([x - len / k * 0.2, w], [x - len / k * 0.7, w * 0.25]); }
    pts.push([0, 0.012]);
    const g = card(pts, 0.003); g.rotateX(-Math.PI / 2); g.rotateZ(0.3 + R() * 0.35); g.rotateY((f / n) * Math.PI * 2 + R() * 0.5); parts.push(g);
  }
  return merge(parts);
}

// ---------------------------------------------------------------- track along a polyline [[x,z],...]
// rails: I-profile (head / web / foot) + tie plates; sleepers: seeded jitter; ballast: a trapezoid gravel bed (solid material)
export function railProfile(L, { railW = 0.026, railH = 0.034 } = {}) {
  return merge([new THREE.BoxGeometry(L, 0.011, railW * 1.15).translate(0, railH / 2 - 0.0055, 0), new THREE.BoxGeometry(L, railH - 0.016, railW * 0.42), new THREE.BoxGeometry(L, 0.007, railW * 1.9).translate(0, -railH / 2 + 0.0035, 0)]);
}
export function trackGeo(pts, { gauge = 0.32, every = 0.16, railW = 0.026, railH = 0.034, sleeperW = 0.07, over = 0.11, seed = 5, ballast = 0.12 } = {}) {
  const rails = [], sl = [], bl = [], R = rng(seed);
  const seg = (ax, az, bx, bz, off) => { const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz) || 1e-4, nx = -dz / L, nz = dx / L; const g = railProfile(L + 0.012, { railW, railH });
    g.rotateY(-Math.atan2(dz, dx)); g.translate((ax + bx) / 2 + nx * off, 0.022 + railH / 2, (az + bz) / 2 + nz * off); return g; };
  for (let i = 0; i < pts.length - 1; i++) for (const s of [-1, 1]) rails.push(seg(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], s * gauge / 2));
  let acc = 0;
  for (let i = 0; i < pts.length - 1; i++) { const [ax, az] = pts[i], [bx, bz] = pts[i + 1], L = Math.hypot(bx - ax, bz - az), yaw = -Math.atan2(bz - az, bx - ax);
    while (acc <= L) { const t = acc / L, x = ax + (bx - ax) * t, z = az + (bz - az) * t, j = (R() - 0.5);
      const g = new THREE.BoxGeometry(sleeperW * (0.9 + R() * 0.25), 0.022 + R() * 0.004, gauge + over * 2 + j * 0.03); g.rotateY(yaw + j * 0.07); g.translate(x, 0.011, z); sl.push(g);
      if (gauge > 0) for (const s of [-1, 1]) { const tp = new THREE.BoxGeometry(sleeperW * 0.8, 0.005, railW * 2.6); tp.translate(0, 0, s * gauge / 2); tp.rotateY(yaw); tp.translate(x, 0.0245, z); rails.push(tp); }
      acc += every; }
    acc -= L;
    if (ballast > 0) { const T = gauge / 2 + over + 0.02, B = T + ballast, g = card([[-B, 0], [B, 0], [T, 0.013], [-T, 0.013]], L + 0.02); g.rotateY(Math.atan2(bx - ax, bz - az)); g.translate((ax + bx) / 2, 0, (az + bz) / 2); bl.push(g); } }
  return { rails: merge(rails), sleepers: merge(sl), ballast: bl.length ? merge(bl) : null };
}
export const RAIL_TOP = 0.056;
// gravel ballast material (solid so the sloped shoulders read as gravel, not cut edge)
export const ballastMat = (W) => paperMat(W, { color: '#8a8780', color2: '#a6a198', trans: 0, mottle: 11, grain: 2.2, solid: true });

// ---------------------------------------------------------------- the hand-car (the TOOL). Origin on the track centre, faces +x.
// Matches art-src/ref/alishan/handcar.png: red plank deck with brass trim, red A-frame with a brass see-saw lever and dark grips,
// spoked iron wheels with brass hubs, a gearbox, a little tool box at the back, coupling rings.
export function handcar(W, { gauge = 0.32 } = {}) {
  const G = new THREE.Group(), body = new THREE.Group(); G.add(body);
  const red = paperMat(W, { color: '#b8412c', color2: '#cf5a38', trans: 0.2, mottle: 3, solid: true });
  const red2 = paperMat(W, { color: '#a5372a', color2: '#bf4a32', trans: 0.2, mottle: 3, solid: true });
  const trim = paperMat(W, { color: '#e2b04a', trans: 0, mottle: 3, solid: true });
  const dark = paperMat(W, { color: '#2a2422', color2: '#3a302a', trans: 0.05, solid: true });
  const bam = paperMat(W, { color: '#d1ad72', color2: '#b08a50', trans: 0.15, grain: 1.4, solid: true });
  const cream = paperMat(W, { color: '#f1e8d2', trans: 0.4 });
  const boxM = paperMat(W, { color: '#6e4a2c', color2: '#84593a', trans: 0.05, mottle: 4, solid: true });
  const K = kit(), wr = 0.085, wy = RAIL_TOP + wr, dw = gauge + 0.14, dy = wy + 0.045;
  // under-frame sills + deck planks with gaps + brass edge trim and corner stakes
  for (const zs of [-1, 1]) K.add(red2, box(0.68, 0.05, 0.035, 0, dy - 0.02, zs * (gauge / 2 + 0.04)));
  const np = 5; for (let i = 0; i < np; i++) { const pw = dw / np; K.add(i % 2 ? red : red2, box(0.66, 0.026, pw - 0.006, 0, dy + 0.013, -dw / 2 + pw * (i + 0.5))); }
  for (const zs of [-1, 1]) K.add(trim, box(0.67, 0.012, 0.012, 0, dy + 0.03, zs * dw / 2));
  for (const xs of [-1, 1]) K.add(trim, box(0.012, 0.012, dw + 0.012, xs * 0.335, dy + 0.03, 0));
  for (const xs of [-1, 1]) for (const zs of [-1, 1]) { K.add(red, box(0.025, 0.07, 0.025, xs * 0.32, dy + 0.06, zs * (dw / 2 - 0.012))); K.add(trim, box(0.05, 0.03, 0.006, xs * 0.3, dy - 0.01, zs * (gauge / 2 + 0.06))); }
  for (const xs of [-1, 1]) K.add(trim, new THREE.TorusGeometry(0.018, 0.005, 4, 10).rotateY(Math.PI / 2).translate(xs * 0.36, dy - 0.02, 0));
  // axles + gearbox
  for (const x of [-0.21, 0.21]) K.add(dark, cyl(0.01, 0.01, gauge + 0.04, x, wy, 0, 6, Math.PI / 2));
  K.add(dark, box(0.08, 0.1, 0.08, -0.02, dy + 0.08, 0)); K.add(trim, cyl(0.008, 0.008, 0.2, 0.0, dy + 0.18, 0.05, 5, 0, 0, 0.35));
  // A-frame (red, both sides) with cross ties
  const ax = -0.02, ay = wy + 0.45;
  for (const z of [-0.075, 0.075]) { K.add(red, beam([-0.19, dy + 0.03, z], [ax, ay, z], 0.028, 0.028, [0, 0, 1]), beam([0.15, dy + 0.03, z], [ax, ay, z], 0.028, 0.028, [0, 0, 1]), box(0.25, 0.022, 0.022, ax - 0.01, dy + 0.17, z)); }
  K.add(trim, cyl(0.012, 0.012, 0.19, ax, ay, 0, 8, Math.PI / 2));
  // tool box at the back
  K.add(boxM, box(0.12, 0.08, 0.13, -0.24, dy + 0.07, 0.06)); K.add(trim, box(0.125, 0.008, 0.135, -0.24, dy + 0.1, 0.06), box(0.012, 0.025, 0.006, -0.24, dy + 0.09, 0.128));
  K.build(body);
  const wheels = [];
  for (const x of [-0.21, 0.21]) for (const z of [-gauge / 2, gauge / 2]) { const w = new THREE.Group(); w.position.set(x, wy, z); body.add(w); const k = kit();
    k.add(dark, new THREE.TorusGeometry(wr - 0.01, 0.012, 5, 20), new THREE.CylinderGeometry(wr + 0.012, wr + 0.012, 0.006, 20).rotateX(Math.PI / 2).translate(0, 0, -Math.sign(z) * 0.012));
    for (let i = 0; i < 4; i++) k.add(dark, box(wr * 1.8, 0.01, 0.01, 0, 0, 0, 0, 0, (i * Math.PI) / 4));
    k.add(trim, cyl(0.022, 0.022, 0.03, 0, 0, 0, 8, Math.PI / 2)); k.build(w); wheels.push(w); }
  // see-saw pump lever
  const lever = new THREE.Group(); lever.position.set(ax, ay, 0); body.add(lever);
  { const k = kit(); k.add(trim, cyl(0.011, 0.011, 0.5, 0, 0, 0, 6, 0, 0, Math.PI / 2)); for (const x of [-0.29, 0.29]) k.add(dark, cyl(0.016, 0.016, 0.1, x, 0, 0, 6, 0, 0, Math.PI / 2)); k.add(trim, cyl(0.03, 0.03, 0.03, 0, 0, 0, 10, Math.PI / 2)); k.build(lever); }
  // slip holder at the front: a cream backboard with gold rim
  const hold = new THREE.Mesh(card([[-0.1, 0], [0.1, 0], [0.1, 0.05], [-0.1, 0.05]], 0.01), cream); hold.rotation.y = Math.PI / 2; hold.position.set(0.25, dy + 0.03, 0); body.add(hold);
  const slot = new THREE.Vector3(0.2, wy + 0.2, 0);
  return {
    group: G, body, lever, wheels, slot, mats: { red, trim }, perch: new THREE.Vector3(-0.24, dy + 0.11, 0.06),
    roll(dist, pump = 1) { for (const w of wheels) w.rotation.z = -dist / wr; lever.rotation.z = Math.sin(dist * 7) * 0.32 * pump; body.position.y = Math.abs(Math.sin(dist * 22)) * 0.006 * pump; },
  };
}

// ---------------------------------------------------------------- a paper tag / slip with text
// ink: text colour. glow: emissive colour (cyan for the model's slips). Faces +z; origin = centre.
export function tag(ctx, W, str, { w = null, h = 0.16, size = 64, scale = 0.0021, color = '#f2e9d4', ink = '#2a241c', glow = null, glowK = 0.9, gold = 0, weight = 700, font = 'serif', gain = 1.3, trans = 0.5, depth = 0.01 } = {}) {
  const G = new THREE.Group();
  const tw = w ?? Math.max(0.18, [...str].reduce((a, c) => a + (/[ -~]/.test(c) ? 0.56 : 1), 0) * size * scale + 0.1);
  const pts = [[-tw / 2, -h / 2], [tw / 2, -h / 2], [tw / 2 + 0.008, h / 2 - 0.01], [tw / 2 - 0.01, h / 2], [-tw / 2, h / 2 + 0.006], [-tw / 2 - 0.01, h / 2 - 0.02]];
  const mat = paperMat(W, { color, color2: color, trans, gold, emit: glow, emitK: glow ? glowK : 0, mottle: 4 });
  const c = new THREE.Mesh(card(pts, depth), mat); G.add(c);
  const t = ctx.text(str, { size, weight, font, color: ink, align: 'center', valign: 'middle', shadow: 0 });
  const tg = t.in3D(scale, { gain }); tg.position.z = depth / 2 + 0.004; G.add(tg);
  return { group: G, text: t, mat, w: tw, show(a) { G.visible = a > 0.002; t.show(a, { style: 'fade', by: 'line', stagger: 0 }); } };
}

// ---------------------------------------------------------------- god-rays: translucent tissue strips of light (additive)
export function rays(W, list, { color = '#fff0c8', k = 0.5 } = {}) {
  const G = new THREE.Group();
  const mat = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uT: W.U.uT, uC: { value: V3(color, k) }, uA: { value: 1 } },
    vertexShader: `${P3} in vec3 position; in vec2 uv; uniform mat4 modelMatrix,viewMatrix,projectionMatrix; out vec2 vU; out vec3 vW; void main(){ vU=uv; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `${P3} in vec2 vU; in vec3 vW; out vec4 o; ${NOISE} uniform vec3 uC; uniform float uT,uA;
      void main(){ float x=vU.x, y=vU.y;
        float edge=smoothstep(0.,.28,x)*smoothstep(1.,.72,x);
        float cutx=vnoise(vec2(x*7.+vW.x*.3,1.7))*.5+.5;                       // fibrous tissue edge
        float len=smoothstep(0.,.55,y)*smoothstep(1.,.85,y);
        float shim=.75+.25*sin(uT*.6+vW.x*.7+y*3.);
        float streak=.7+.3*vnoise(vec2(x*18.,y*1.5+uT*.05));
        float a=edge*len*shim*streak*mix(.8,1.,cutx);
        o=vec4(uC*a*uA,1.); }` });
  for (const { p, w = 1.4, L = 22, rz = 0.35, ry = 0, k: kk = 1 } of list) {
    const g = new THREE.PlaneGeometry(w, L); g.translate(0, -L / 2, 0);
    const m = new THREE.Mesh(g, mat); m.position.set(...p); m.rotation.set(0, ry, rz); m.scale.x = kk; m.renderOrder = 6; G.add(m);
  }
  G.userData.mat = mat; return G;
}

// ---------------------------------------------------------------- a paper box whose faces all read as sheet (not cut edge):
// paperMat treats faces whose LOCAL normal isn't ±z as cream cut edges, so each face is its own plane mesh rotated into place.
export function paperBox(mat, w, h, d, { faces = 'pxnxpynypznz' } = {}) {
  const G = new THREE.Group();
  const F = { px: [d, h, [0, Math.PI / 2, 0], [w / 2, 0, 0]], nx: [d, h, [0, -Math.PI / 2, 0], [-w / 2, 0, 0]], py: [w, d, [-Math.PI / 2, 0, 0], [0, h / 2, 0]], ny: [w, d, [Math.PI / 2, 0, 0], [0, -h / 2, 0]], pz: [w, h, [0, 0, 0], [0, 0, d / 2]], nz: [w, h, [0, Math.PI, 0], [0, 0, -d / 2]] };
  for (const k of Object.keys(F)) { if (!faces.includes(k)) continue; const [a, b, r, p] = F[k]; const m = new THREE.Mesh(new THREE.PlaneGeometry(a, b), mat); m.rotation.set(...r); m.position.set(...p); G.add(m); }
  return G;
}
