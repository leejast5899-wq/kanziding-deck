// Shared Route A 3D props, museum lightboxes, volumetric soft spots, dust motes & AI cut-paper standees for 《樂天，女孩》 (Cheer, Girl).
import * as THREE from 'three';
import { NOISE } from '@engine/engine/glsl.js';
import { makeParticles } from '@engine/world/world.js';
import { P3 } from './kit.js';
import { CAST } from './cast.js';
import { paperMat, PAPER_GLSL, assetTex, blob } from './paper.js';

// Smooth linear hex color interpolation for lighting transitions (eliminates hard pop)
const _cA = new THREE.Color(), _cB = new THREE.Color();
export function lerpHex(hexA, hexB, t) {
  _cA.set(hexA); _cB.set(hexB);
  _cA.lerp(_cB, Math.max(0, Math.min(1, t)));
  return '#' + _cA.getHexString();
}

// High-DPI mipmapped canvas texture painted cleanly onto 3D props & editorial slates
export function signTex(drawFn, w = 1024, h = 1024) {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const g = cv.getContext('2d');
  drawFn(g, w, h);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

// Subtle 35mm floating dust motes catching stadium spots & vanity bulbs
export function makeDust(scene, {
  count = 130,
  box = [16, 6.0, 12],
  center = [0, 2.6, -1.2],
  size = [0.02, 0.05],
  color = '#ffd2a2',
  color2 = '#5ecce8',
  intensity = 2.0,
  drift = [0.05, 0.03, 0.02],
} = {}) {
  const p = makeParticles({
    count, box, center, size, color, color2, intensity, drift,
    twinkle: 0.7, additive: true, seed: 23,
  });
  scene.add(p.mesh);
  return p;
}

// Soft-edge volumetric spotlight cone (smooth fresnel + vertical fade, zero hard trapezoid cut)
export function makeSoftSpot(W, { color = '#ff965a', opacity = 0.14, r = 3.2, h = 8.4, pos = [0, 4.2, 0] } = {}) {
  const u = { uC: { value: new THREE.Color(color) }, uA: { value: opacity }, uCam: W.U.uCam };
  const mat = new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3,
    uniforms: u,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: `${P3}
      in vec3 position,normal; in vec2 uv;
      uniform mat4 modelMatrix,viewMatrix,projectionMatrix;
      out vec3 vW,vN; out vec2 vUv;
      void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal); vUv=uv; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `${P3}
      in vec3 vW,vN; in vec2 vUv; out vec4 o;
      uniform vec3 uC,uCam; uniform float uA;
      void main(){
        vec3 V=normalize(uCam - vW);
        float edge=pow(abs(dot(normalize(vN), V)), 2.2);
        float vfade=smoothstep(0.0, 0.28, vUv.y) * smoothstep(1.0, 0.62, vUv.y);
        o=vec4(uC, edge * vfade * uA);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.ConeGeometry(r, h, 32, 1, true), mat);
  mesh.position.set(...pos);
  return { mesh, u };
}

// Refined beveled obsidian & brushed-gold museum gallery lightbox for Keynote reference photos & cast portraits
export function makeFrameCard(ctx, W, key, {
  h = null,
  w = null,
  title = '',
  sub = '',
  accent = '#d8b068',
  backColor = '#141118',
  glow = true,
  shadow = true,
  yCenter = true,
  tint = '#ffffff',
  vignette = 0.0,
} = {}) {
  const asp = CAST[key] || 1.5;
  let pw, ph;
  if (w != null && h != null) { pw = w; ph = h; }
  else if (h != null) { ph = h; pw = h * asp; }
  else if (w != null) { pw = w; ph = w / asp; }
  else { pw = 2.4; ph = pw / asp; }

  const grp = new THREE.Group();
  const inner = new THREE.Group();
  grp.add(inner);
  const pad = 0.08;
  const fw = pw + pad * 2;
  const fh = ph + pad * 2;
  const cy = yCenter ? 0 : fh / 2;

  const boxM = paperMat(W, { color: backColor, color2: '#1f1b24', solid: true, gold: 0.35, rim: 0.45 });
  const backing = new THREE.Mesh(new THREE.BoxGeometry(fw, fh, 0.055), boxM);
  backing.position.y = cy;
  inner.add(backing);

  // Subtle brushed-gold hairline rim around image
  let trimM = null;
  if (glow) {
    trimM = new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.78 });
    const tW = fw + 0.02, tH = fh + 0.02, tB = 0.018;
    const top = new THREE.Mesh(new THREE.BoxGeometry(tW, tB, 0.062), trimM); top.position.set(0, cy + fh / 2, 0);
    const bot = new THREE.Mesh(new THREE.BoxGeometry(tW, tB, 0.062), trimM); bot.position.set(0, cy - fh / 2, 0);
    const lft = new THREE.Mesh(new THREE.BoxGeometry(tB, tH, 0.062), trimM); lft.position.set(-fw / 2, cy, 0);
    const rgt = new THREE.Mesh(new THREE.BoxGeometry(tB, tH, 0.062), trimM); rgt.position.set(fw / 2, cy, 0);
    inner.add(top, bot, lft, rgt);
  }

  const baseTint = new THREE.Color(tint);
  const photoMat = new THREE.MeshBasicMaterial({ map: ctx.tex(key), color: baseTint.clone() });
  const photo = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), photoMat);
  photo.position.set(0, cy, 0.032);
  inner.add(photo);

  // Optional soft darkroom edge vignette so dark-scene cards blend into obsidian walls instead of glaring
  if (vignette > 0) {
    const vigTex = signTex((g, vw, vh) => {
      g.clearRect(0, 0, vw, vh);
      const rg = g.createRadialGradient(vw / 2, vh / 2, vw * 0.24, vw / 2, vh / 2, vw * 0.64);
      rg.addColorStop(0, 'rgba(0,0,0,0)');
      rg.addColorStop(1, `rgba(6,8,14,${Math.min(0.75, vignette)})`);
      g.fillStyle = rg; g.fillRect(0, 0, vw, vh);
    }, 256, 256);
    const vigMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(pw, ph),
      new THREE.MeshBasicMaterial({ map: vigTex, transparent: true, depthWrite: false })
    );
    vigMesh.position.set(0, cy, 0.034);
    inner.add(vigMesh);
  }

  let capMat = null;
  if (title || sub) {
    const capH = 0.36;
    const capTex = signTex((g, cw, ch) => {
      g.clearRect(0, 0, cw, ch);
      g.fillStyle = 'rgba(10, 9, 14, 0.90)';
      g.fillRect(0, 0, cw, ch);
      g.fillStyle = accent;
      g.fillRect(0, 0, 12, ch);
      if (title) {
        g.fillStyle = '#f5eee2';
        g.font = '700 64px "NotoSansTC", sans-serif';
        g.textAlign = 'left';
        g.textBaseline = 'middle';
        g.fillText(title, 34, sub ? ch * 0.38 : ch * 0.5);
      }
      if (sub) {
        g.fillStyle = '#c4bab0';
        g.font = '400 42px "NotoSansTC", sans-serif';
        g.textAlign = 'left';
        g.textBaseline = 'middle';
        g.fillText(sub, 34, title ? ch * 0.76 : ch * 0.5);
      }
    }, 1024, 192);
    capMat = new THREE.MeshBasicMaterial({ map: capTex, transparent: true, opacity: 1 });
    const capMesh = new THREE.Mesh(new THREE.PlaneGeometry(fw, capH), capMat);
    capMesh.position.set(0, cy - fh / 2 - capH * 0.56, 0.02);
    inner.add(capMesh);
  }

  if (shadow) {
    const sh = blob(fw * 0.45, 0.45);
    sh.position.y = yCenter ? -fh / 2 - 0.12 : 0.01;
    grp.add(sh);
  }

  // Spotlight Focus controller: k in [0, 1] floats the active card forward (+liftZ) and dims inactive cards
  const focus = (k, { liftZ = 0.24, dimMin = 0.54 } = {}) => {
    const c = Math.max(0, Math.min(1, k));
    inner.position.z = c * liftZ;
    const br = dimMin + (1 - dimMin) * c;
    photoMat.color.copy(baseTint).multiplyScalar(br);
    if (trimM) trimM.opacity = 0.25 + 0.75 * c;
    if (capMat) capMat.opacity = 0.52 + 0.48 * c;
  };

  return { group: grp, inner, photoMat, trimM, focus, w: fw, h: fh };
}

// Taipei Gymnasium maple court floor texture with subtle warm-dark paper wood planks
export function mapleFloorTex() {
  return signTex((g, w, h) => {
    g.fillStyle = '#241711';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 64; i++) {
      const y = (i / 64) * h;
      g.fillStyle = i % 2 === 0 ? 'rgba(224, 132, 76, 0.045)' : 'rgba(8, 5, 4, 0.14)';
      g.fillRect(0, y, w, h / 64);
      g.fillStyle = 'rgba(0,0,0,0.22)';
      g.fillRect(0, y, w, 1.5);
    }
    const rg = g.createRadialGradient(w * 0.45, h * 0.56, 40, w * 0.45, h * 0.56, w * 0.48);
    rg.addColorStop(0, 'rgba(255, 165, 96, 0.14)');
    rg.addColorStop(0.55, 'rgba(180, 62, 34, 0.05)');
    rg.addColorStop(1, 'rgba(0, 0, 0, 0.35)');
    g.fillStyle = rg;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(228, 102, 64, 0.48)';
    g.lineWidth = 8;
    g.strokeRect(72, 72, w - 144, h - 144);
    g.beginPath();
    g.arc(w / 2, h / 2, 185, 0, Math.PI * 2);
    g.stroke();
  }, 1024, 1024);
}

// Moody obsidian matte cardstock texture for darkroom & gallery floors/walls
export function darkWallTex() {
  return signTex((g, w, h) => {
    g.fillStyle = '#09080c';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) {
      const x = (i * 197) % w;
      const y = (i * 313) % h;
      g.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.015)' : 'rgba(0,0,0,0.22)';
      g.fillRect(x, y, 24, 2);
    }
    const vig = g.createRadialGradient(w / 2, h / 2, 80, w / 2, h / 2, w * 0.56);
    vig.addColorStop(0, 'rgba(255, 224, 178, 0.06)');
    vig.addColorStop(1, 'rgba(0, 0, 0, 0.55)');
    g.fillStyle = vig; g.fillRect(0, 0, w, h);
  }, 1024, 1024);
}

const STANDEE_VERT = `${P3}
in vec3 position,normal; in vec2 uv;
uniform mat4 modelMatrix,viewMatrix,projectionMatrix;
out vec3 vW,vN,vL; out vec2 vUv;
void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal); vL=position; vUv=uv; gl_Position=projectionMatrix*viewMatrix*w; }`;

// Route A double-sided paper-craft cutout standee
export function noirStandee(W, key, { h = 1.75, aspect = 0.5, yOffset = 0, trans = 0.14, backDark = 0.24, selfLit = 0.34, shadow = false } = {}) {
  const w = h * aspect;
  const geo = new THREE.PlaneGeometry(w, h);
  geo.translate(0, h / 2 + yOffset, 0);
  const tex = assetTex(key);
  const u = { ...W.U, uTex: { value: tex }, uTrans: { value: trans }, uBackDark: { value: backDark }, uSelfLit: { value: selfLit } };
  const frag = (back) => `${P3} in vec3 vW,vN,vL; in vec2 vUv; out vec4 o; ${NOISE} ${PAPER_GLSL}
    uniform sampler2D uTex; uniform float uTrans,uBackDark,uSelfLit;
    void main(){
      vec2 uv=vec2(${back ? '1.-vUv.x' : 'vUv.x'}, vUv.y);
      vec4 t=texture(uTex,uv);
      if(t.a<.42) discard;
      float rim=smoothstep(.42,.9,t.a);
      vec3 base=t.rgb;
      vec3 alb=${back ? 'base*uBackDark' : 'base'};
      alb*=1.+(fiber(vL.xy*.8)-.5)*.08;
      alb=mix(vec3(.09,.07,.08),alb,rim);
      vec3 c=paperShade(alb,normalize(vN),vW,uTrans)+alb*uSelfLit;
      o=vec4(fogit(c,vW),1.);
    }`;
  const mk = (back) => new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, uniforms: u, side: back ? THREE.BackSide : THREE.FrontSide,
    vertexShader: STANDEE_VERT, fragmentShader: frag(back),
  });
  const G = new THREE.Group();
  const front = new THREE.Mesh(geo, mk(false));
  const back = new THREE.Mesh(geo, mk(true));
  G.add(front, back);
  if (shadow) G.add(blob(w * 0.56, 0.52));
  return { group: G, front, back, w, h };
}

// Reusable 2-meter black-windbreaker mascot cutout with independent 15°-tilting vintage baseball head
export function makeMascot(W, { scale = 1, glowRed = true, shadow = false } = {}) {
  const grp = new THREE.Group();
  const bodyCard = noirStandee(W, 'cast_mascot_body', {
    h: 1.62, aspect: CAST.cast_mascot_body || 0.5033, backDark: 0.22, selfLit: 0.32, shadow,
  });
  grp.add(bodyCard.group);

  const leftArm = new THREE.Group(); leftArm.position.set(-0.36, 1.38, 0.02);
  const rightArm = new THREE.Group(); rightArm.position.set(0.36, 1.38, 0.02);
  grp.add(leftArm, rightArm);

  const headGrp = new THREE.Group();
  headGrp.position.set(0, 1.56, 0.03);
  const headCard = noirStandee(W, 'cast_mascot_head', {
    h: 0.66, aspect: CAST.cast_mascot_head || 0.9457, yOffset: -0.06, backDark: 0.18, selfLit: 0.36,
  });
  headGrp.add(headCard.group);

  const redDot = new THREE.Mesh(
    new THREE.SphereGeometry(0.018, 10, 10),
    new THREE.MeshBasicMaterial({ color: glowRed ? '#ff3628' : '#111111' })
  );
  redDot.position.set(0.055, 0.17, 0.025);
  headGrp.add(redDot);

  grp.add(headGrp);
  grp.scale.setScalar(scale);
  return { group: grp, head: headGrp, leftArm, rightArm, redDot };
}

// Reusable Route A character standee (Coco / K 大 with 400mm cannon / K 大 stalking)
export function makeSilhouette(W, { height = 1.65, kneeTape = false, telephoto = false, role = null, shadow = true } = {}) {
  let key = 'cast_kda';
  let aspect = CAST.cast_kda || 0.3389;
  if (role === 'coco' || kneeTape || (!telephoto && height < 1.68 && role !== 'kda')) {
    key = 'cast_coco';
    aspect = CAST.cast_coco || 0.3144;
  } else if (role === 'kda_cam' || telephoto) {
    key = 'cast_kda_cam';
    aspect = CAST.cast_kda_cam || 0.4167;
  }
  const c = noirStandee(W, key, { h: height, aspect, backDark: 0.22, selfLit: 0.36, shadow });
  return c.group;
}

// Reusable cinema camera rig on tripod (FX3 / ZV-E1)
export function makeCinemaCam(W, { label = 'A 機 FX3', color = '#d64136', coneLen = 4.2 } = {}) {
  const grp = new THREE.Group();
  const darkM = paperMat(W, { color: '#1b1c22', color2: '#2a2c35', solid: true, rim: 0.4 });
  const metalM = paperMat(W, { color: '#555966', solid: true });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.4;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.01, 1.25, 6), metalM);
    leg.position.set(Math.cos(a) * 0.24, 0.58, Math.sin(a) * 0.24);
    leg.rotation.z = -Math.cos(a) * 0.32;
    leg.rotation.x = Math.sin(a) * 0.32;
    grp.add(leg);
  }
  const head = new THREE.Group(); head.position.set(0, 1.22, 0);
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.24), darkM);
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.068, 0.28, 14), darkM);
  lens.rotation.x = Math.PI / 2; lens.position.set(0, 0, 0.24);
  const matte = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.15, 0.06), darkM);
  matte.position.set(0, 0, 0.4);
  const tally = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), new THREE.MeshBasicMaterial({ color }));
  tally.position.set(0.07, 0.09, 0.08);
  const coneGeo = new THREE.ConeGeometry(coneLen * 0.34, coneLen, 4, 1, true);
  coneGeo.rotateY(Math.PI / 4);
  coneGeo.rotateX(-Math.PI / 2);
  coneGeo.translate(0, 0, coneLen * 0.5 + 0.42);
  const cone = new THREE.Mesh(coneGeo, new THREE.MeshBasicMaterial({
    color, transparent: true, opacity: 0.11, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  head.add(body, lens, matte, tally, cone);

  const lt = signTex((g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = 'rgba(10,9,13,0.88)';
    g.fillRect(30, 80, w - 60, h - 160);
    g.strokeStyle = color; g.lineWidth = 10; g.strokeRect(30, 80, w - 60, h - 160);
    g.fillStyle = '#f5eee4'; g.font = '700 120px "NotoSansTC", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(label, w / 2, h / 2);
  }, 1024, 384);
  const tag = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.28), new THREE.MeshBasicMaterial({ map: lt, transparent: true }));
  tag.position.set(0, 0.35, 0);
  head.add(tag);

  grp.add(head);
  return { group: grp, head, cone };
}

// Animated telephoto / stalking sightline beam + pulsing target ring between two 3D points
export function makeSightline({ color = '#ff3628', radius = 0.009 } = {}) {
  const grp = new THREE.Group();
  const beamMat = new THREE.MeshBasicMaterial({
    color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, 1, 6), beamMat);
  const ringMat = new THREE.MeshBasicMaterial({
    color, transparent: true, opacity: 0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.11, 0.14, 32), ringMat);
  const dotMat = new THREE.MeshBasicMaterial({
    color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const dot = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), dotMat);
  grp.add(beam, ring, dot);

  const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _dir = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
  function set(pA, pB, opacity = 1, t = 0) {
    _a.set(pA[0], pA[1], pA[2]);
    _b.set(pB[0], pB[1], pB[2]);
    const len = Math.max(0.001, _a.distanceTo(_b));
    _dir.copy(_b).sub(_a).normalize();
    beam.position.copy(_a).add(_b).multiplyScalar(0.5);
    beam.scale.set(1, len, 1);
    beam.quaternion.setFromUnitVectors(_up, _dir);
    ring.position.copy(_b);
    ring.scale.setScalar(0.85 + 0.35 * Math.sin(t * 5.0));
    dot.position.copy(_b);
    const op = Math.max(0, Math.min(1, opacity));
    beamMat.opacity = op * 0.52;
    ringMat.opacity = op * 0.85;
    dotMat.opacity = op;
    grp.visible = op > 0.01;
  }
  return { group: grp, set, ring };
}

// Soft radial camera-shutter flash burst (for stealth telephoto / paparazzi bursts)
export function makeShutterFlash({ color = '#eef7ff', size = 1.4 } = {}) {
  const tex = signTex((g, w, h) => {
    const rg = g.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2);
    rg.addColorStop(0, 'rgba(255,255,255,1)');
    rg.addColorStop(0.22, 'rgba(220,242,255,0.72)');
    rg.addColorStop(0.55, 'rgba(120,195,245,0.18)');
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rg;
    g.fillRect(0, 0, w, h);
  }, 256, 256);
  const mat = new THREE.MeshBasicMaterial({
    map: tex, color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat);
  mesh.visible = false;
  function pulse(t, active, { period = 1.6, burst = 1 } = {}) {
    if (active <= 0.01) { mat.opacity = 0; mesh.visible = false; return 0; }
    const cyc = (t % period) / period;
    let fl = 0;
    if (cyc < 0.07) fl = Math.sin((cyc / 0.07) * Math.PI);
    else if (burst > 1 && cyc > 0.11 && cyc < 0.17) fl = Math.sin(((cyc - 0.11) / 0.06) * Math.PI) * 0.85;
    const op = fl * active;
    mat.opacity = op;
    mesh.scale.setScalar(0.55 + op * 0.95);
    mesh.visible = op > 0.02;
    return op;
  }
  return { mesh, pulse, mat };
}

// Floating 1.50:1 viewfinder tracking reticle with REC blink (for peeping / telephoto lock-on)
export function makeViewfinderReticle({ w = 1.25, h = 0.84, color = '#e8c98a', label = 'REC · 400mm' } = {}) {
  const tex = signTex((g, cw, ch) => {
    g.clearRect(0, 0, cw, ch);
    const m = 32, tk = 64;
    g.strokeStyle = color;
    g.lineWidth = 10;
    for (const [x, y, dx, dy] of [[m, m, tk, tk], [cw - m, m, -tk, tk], [m, ch - m, tk, -tk], [cw - m, ch - m, -tk, -tk]]) {
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + dx, y); g.moveTo(x, y); g.lineTo(x, y + dy); g.stroke();
    }
    // Center AF brackets
    g.strokeStyle = 'rgba(255, 70, 56, 0.85)';
    g.lineWidth = 6;
    g.strokeRect(cw / 2 - 44, ch / 2 - 44, 88, 88);
    // Top-right REC tag
    g.fillStyle = '#ff3628';
    g.beginPath(); g.arc(m + 28, m + 36, 14, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#f5eee2';
    g.font = '700 38px "JetBrainsMono", monospace';
    g.textAlign = 'left'; g.textBaseline = 'middle';
    g.fillText(label, m + 56, m + 38);
  }, 768, 512);
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  mesh.visible = false;
  return { mesh, mat };
}

// Floating 4x6 instant Polaroid stealth snapshot card (for captured photos drifting or hanging on red threads)
export function makePolaroid(ctx, key, { w = 0.62, label = '', accent = '#d94532' } = {}) {
  const h = w * 1.18;
  const grp = new THREE.Group();
  const frameTex = signTex((g, cw, ch) => {
    g.fillStyle = '#ede6d8';
    g.fillRect(0, 0, cw, ch);
    g.strokeStyle = 'rgba(40,30,24,0.22)';
    g.lineWidth = 8;
    g.strokeRect(4, 4, cw - 8, ch - 8);
    if (label) {
      g.fillStyle = '#241e1c';
      g.font = '700 44px "NotoSansTC", sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(label, cw / 2, ch * 0.90);
    }
  }, 512, 604);
  const frameMat = new THREE.MeshBasicMaterial({ map: frameTex, transparent: true, opacity: 1, side: THREE.DoubleSide });
  const frame = new THREE.Mesh(new THREE.PlaneGeometry(w, h), frameMat);
  const picMat = new THREE.MeshBasicMaterial({ map: ctx.tex(key), transparent: true, opacity: 1 });
  const pic = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.86, w * 0.86), picMat);
  pic.position.set(0, h * 0.08, 0.004);
  const pin = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 8), new THREE.MeshBasicMaterial({ color: accent }));
  pin.position.set(0, h * 0.45, 0.012);
  grp.add(frame, pic, pin);
  function setOpacity(op) {
    const c = Math.max(0, Math.min(1, op));
    frameMat.opacity = c;
    picMat.opacity = c;
    pin.visible = c > 0.1;
    grp.visible = c > 0.02;
  }
  return { group: grp, setOpacity };
}

// Draped string of warm fairy lights for K 大's shrine wall (can click off bulb-by-bulb)
export function makeFairyLights(points, { color = '#ffd28a' } = {}) {
  const grp = new THREE.Group();
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const wire = new THREE.Mesh(
    new THREE.TubeGeometry(curve, 36, 0.006, 5, false),
    new THREE.MeshBasicMaterial({ color: '#242026' })
  );
  grp.add(wire);
  const bulbs = [];
  const count = 14;
  const geo = new THREE.SphereGeometry(0.036, 8, 8);
  for (let i = 0; i < count; i++) {
    const pt = curve.getPoint((i + 0.5) / count);
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95 });
    const b = new THREE.Mesh(geo, mat);
    b.position.copy(pt).add(new THREE.Vector3(0, -0.04, 0.01));
    grp.add(b);
    bulbs.push({ mesh: b, mat, idx: i });
  }
  function update(t, litRatio = 1) {
    bulbs.forEach((b) => {
      const thresh = b.idx / count;
      const on = litRatio > thresh ? 1 : 0;
      const tw = 0.72 + 0.28 * Math.sin(t * 2.8 + b.idx * 1.3);
      b.mat.opacity = on * tw;
      b.mesh.scale.setScalar(on ? 0.85 + 0.25 * tw : 0.35);
    });
  }
  return { group: grp, update };
}

// Clinical flickering overhead fluorescent tube fixture
export function makeFluorescentBar(w = 3.6, { color = '#e6f6ff' } = {}) {
  const grp = new THREE.Group();
  const housing = new THREE.Mesh(
    new THREE.BoxGeometry(w + 0.12, 0.07, 0.14),
    new THREE.MeshBasicMaterial({ color: '#1a1e26' })
  );
  housing.position.y = 0.04;
  const tubeMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1 });
  const tube = new THREE.Mesh(new THREE.BoxGeometry(w, 0.045, 0.08), tubeMat);
  grp.add(housing, tube);
  function setPower(t, power, seed = 0) {
    const p = Math.max(0, Math.min(1, power));
    // Realistic ballast buzz flicker during startup (0.05..0.55) or dying out
    const unstable = p > 0.02 && p < 0.6 ? (Math.sin(t * 48 + seed * 7) > -0.25 ? 1 : 0.15) : 1;
    const op = p * unstable;
    tubeMat.opacity = op;
    return op;
  }
  return { group: grp, setPower, tubeMat };
}
