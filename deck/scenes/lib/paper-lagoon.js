// Helpers shared by the lagoon (七股) and tea (坪林) scenes: a timed shot list, paper labels with ink text,
// 黑面琵鷺 geometry (standing / feeding / flying), tea bushes, flat cut-paper islands, instance setters.
import * as THREE from 'three';
import { E, lerp, clamp } from '@engine/scene.js';
import { rng } from '@engine/engine/util.js';
import { card, merge, paperMat } from './paper.js';

// Camera shot list: keys[0] is the base pose; every later key {b, a, z, p, t, fov, ease} blends in over
// seconds a..z of beat b. Pure function of beat state; `drift(s, P, T)` may add slow motion.
export function shots(cam, keys, drift = null) {
  const P = new THREE.Vector3(), T = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3();
  return (s) => {
    const k0 = keys[0]; P.set(...k0.p); T.set(...k0.t); let fov = k0.fov || 30;
    for (let i = 1; i < keys.length; i++) {
      const K = keys[i]; if (K.b >= s.n) continue; const k = s.k(K.b, K.a, K.z, K.ease || E.io3); if (k <= 0) continue;
      P.lerp(A.set(...K.p), k); T.lerp(B.set(...K.t), k); if (K.fov) fov = lerp(fov, K.fov, k);
    }
    if (drift) drift(s, P, T);
    cam.position.copy(P); cam.lookAt(T); if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); }
  };
}

// A paper card with ink text on its front (+z). Text is fitted to the card.
export function label(ctx, W, str, { w = 1, h = 0.3, paper = '#efe4cc', paper2 = null, ink = '#2b2520', size = 64, weight = 600, gold = 0, trans = 0.3,
  emit = null, emitK = 0, depth = 0.012, gain = 1, pad = 0.6, font = 'serif', fill = 0.86 } = {}) {
  const g = new THREE.Group();
  const mat = paperMat(W, { color: paper, color2: paper2 || paper, trans, gold, emit, emitK, mottle: 3 });
  const mesh = new THREE.Mesh(card([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]], depth), mat); g.add(mesh);
  const t = ctx.text(str, { size, weight, font, color: ink, align: 'center', valign: 'middle', shadow: 0 });
  const est = t.width || [...str].reduce((a, c) => a + (c.charCodeAt(0) > 255 ? size : size * 0.56), 0);
  const sc = Math.min(h * pad / size, w * fill / est);
  const tg = t.in3D(sc, { gain }); tg.position.z = depth / 2 + 0.003; g.add(tg);
  t.show(1, { style: 'fade', by: 'line', stagger: 0 });
  return { group: g, mat, text: t, tg, mesh };
}
// Free ink text in the world (no card), anchored at its centre.
export function ink(ctx, str, { size = 64, weight = 600, color = '#2b2520', h = 0.05, gain = 1, font = 'serif', align = 'center' } = {}) {
  const t = ctx.text(str, { size, weight, font, color, align, valign: 'middle', shadow: 0 });
  const g = t.in3D(h / size, { gain }); t.show(1, { style: 'fade', by: 'line', stagger: 0 });
  return { t, g };
}

// irregular flat island / mudflat outline (in xy; rotate to lie flat)
export function islandShape(rx, ry, seed = 1, n = 40, rough = 0.22) {
  const R = rng(seed), ph = [R() * 6, R() * 6, R() * 6], pts = [];
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; const r = 1 + rough * (Math.sin(a * 2 + ph[0]) * 0.5 + Math.sin(a * 5 + ph[1]) * 0.3 + Math.sin(a * 11 + ph[2]) * 0.2); pts.push([Math.cos(a) * rx * r, Math.sin(a) * ry * r]); }
  return pts;
}
// a flat-lying card mesh (rotate the mesh, not the geometry: paperMat reads the cut edge from the local normal)
export function flatCard(pts, mat, depth = 0.04) { const m = new THREE.Mesh(card(pts, depth), mat); m.rotation.x = -Math.PI / 2; return m; }

// ---------------------------------------------------------------- 黑面琵鷺 (black-faced spoonbill), facing +x
const ell = (rx, ry, rz, x, y, z, rz0 = 0) => { const g = new THREE.SphereGeometry(1, 10, 7); g.scale(rx, ry, rz); if (rz0) g.rotateZ(rz0); g.translate(x, y, z); return g; };
const tube = (pts, r) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 8, r, 6, false);
const rod = (a, b, r) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A); const g = new THREE.CylinderGeometry(r, r, d.length(), 5); g.translate(0, d.length() / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate(...a); return g; };
// the spatula bill: flat top-view card along +x, base at origin
function spoon(len = 0.2, w = 0.05) {
  const g = card([[0, -0.013], [len * 0.62, -0.01], [len * 0.82, -w / 2], [len, -w * 0.32], [len * 1.02, 0], [len, w * 0.32], [len * 0.82, w / 2], [len * 0.62, 0.01], [0, 0.013]], 0.012);
  g.rotateX(Math.PI / 2); return g;
}
export function spoonbill(pose = 'feed') {
  const white = [ell(0.25, 0.12, 0.11, 0, 0.46, 0, -0.12), ell(0.1, 0.05, 0.07, -0.25, 0.46, 0, 0.2)], black = [];
  // crest feathers (breeding plumes) — a few cut cards
  if (pose === 'feed') {
    white.push(tube([[0.18, 0.5, 0], [0.3, 0.46, 0], [0.36, 0.32, 0], [0.38, 0.19, 0]], 0.034), ell(0.055, 0.045, 0.042, 0.39, 0.16, 0));
    const b = spoon(); b.rotateZ(-1.25); b.translate(0.41, 0.15, 0); black.push(b, ell(0.035, 0.035, 0.044, 0.415, 0.16, 0));
  } else {
    white.push(tube([[0.17, 0.52, 0], [0.27, 0.62, 0], [0.25, 0.74, 0], [0.31, 0.8, 0]], 0.034), ell(0.055, 0.045, 0.042, 0.33, 0.8, 0), ell(0.06, 0.02, 0.02, 0.27, 0.84, 0, 0.5));
    const b = spoon(); b.rotateZ(-0.3); b.translate(0.36, 0.79, 0); black.push(b, ell(0.035, 0.035, 0.044, 0.355, 0.8, 0));
  }
  for (const z of [-0.04, 0.04]) black.push(rod([0.01, 0.4, z], [0.03, 0.2, z * 1.3], 0.012), rod([0.03, 0.2, z * 1.3], [0.0, 0, z * 1.4], 0.011));
  return { white: merge(white), black: merge(black) };
}
// flying: body at origin, long neck forward, legs trailing; wings separate (hinge on x axis, extend +z)
export function spoonbillFly() {
  const white = merge([ell(0.25, 0.075, 0.085, 0, 0, 0), ell(0.1, 0.04, 0.06, -0.25, 0, 0), tube([[0.18, 0.02, 0], [0.34, 0.035, 0], [0.47, 0.03, 0]], 0.028), ell(0.052, 0.042, 0.04, 0.5, 0.03, 0)]);
  const b = spoon(0.19, 0.046); b.rotateZ(-0.12); b.translate(0.53, 0.025, 0);
  const black = merge([b, ell(0.032, 0.032, 0.042, 0.525, 0.03, 0), rod([-0.12, -0.03, 0.03], [-0.52, -0.04, 0.035], 0.011), rod([-0.12, -0.03, -0.03], [-0.52, -0.04, -0.035], 0.011)]);
  const wpts = [[0.15, 0], [0.16, 0.3], [0.1, 0.62], [-0.04, 0.74], [-0.12, 0.66], [-0.2, 0.32], [-0.14, 0]];
  const wing = card(wpts, 0.01); wing.rotateX(Math.PI / 2); // xy → xz (extends toward -z); mirror for the other side
  const wingL = wing.clone(); wingL.scale(1, 1, -1);
  return { white, black, wingL, wingR: wing };
}

// a rounded tea bush (clipped camellia hedge): squashed low-poly sphere, half-buried
export function teaBush() { const g = new THREE.IcosahedronGeometry(1, 1); g.scale(0.5, 0.36, 0.34); g.translate(0, 0.16, 0); return g; }

// instance setter
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
export function setI(mesh, i, x, y, z, rx = 0, ry = 0, rz = 0, sc = 1) {
  _p.set(x, y, z); _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')); if (Array.isArray(sc)) _s.set(...sc); else _s.setScalar(sc);
  _m.compose(_p, _q, _s); mesh.setMatrixAt(i, _m); return _m;
}
export function instMesh(geo, mat, n) { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; for (let i = 0; i < n; i++) setI(m, i, 0, -999, 0, 0, 0, 0, 0); return m; }
export const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
