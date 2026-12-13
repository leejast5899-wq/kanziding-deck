// Helpers shared by the "paper" agent's scenes (skill / plug / schedule): canvas textures, contact shadows,
// 3D labels, glow sprites and a rounded-slab geometry. Build-time only; nothing here keeps per-frame state.
import * as THREE from 'three';
import { fontCss } from '@engine/engine/text.js';
import { P3 } from './kit.js';
import { lin } from '@engine/engine/util.js';

export const font = (w, px, fam = 'sans') => fontCss(w, px, fam);

// Draw once into a canvas → texture. srgb=false keeps raw bytes (decode by hand in RawShaderMaterials).
export function canvasTex(w, h, draw, { srgb = false, flipY = true } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.flipY = flipY;
  t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
}

// rounded-rect path helper for 2D canvas
export function rrect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

// soft contact shadow lying on y=0 (multiply blend). k = darkness at centre.
export function contact(w, h, k = 0.7, soft = 0.25) {
  const U = { uK: { value: k } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: U, transparent: true, depthWrite: false, blending: THREE.MultiplyBlending, premultipliedAlpha: true,
    vertexShader: `${P3} in vec3 position; in vec2 uv; uniform mat4 projectionMatrix,modelViewMatrix; out vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `${P3} in vec2 vUv; out vec4 o; uniform float uK; void main(){ vec2 d=abs(vUv-.5)*2.; vec2 q=max(d-(1.-${soft.toFixed(3)}),0.)/${soft.toFixed(3)}; float a=1.-smoothstep(0.,1.,length(q)); o=vec4(vec3(1.-uK*a),1.); }` }));
  m.rotation.x = -Math.PI / 2; m.renderOrder = 2; return { mesh: m, U };
}

// text placed in the world. returns { t, g } — call t.show(p) each frame.
export function label(ctx, str, o, scale = 0.004, gain = 1, { depthTest = true } = {}) {
  const t = ctx.text(str, { align: 'center', valign: 'middle', shadow: 0, ...o });
  const g = t.in3D(scale, { gain, depthTest });
  return { t, g };
}

// additive glow sprite (camera-facing), size in world units. U.uI scales brightness.
export function sprite(color, size = 1, intensity = 4) {
  const U = { uC: { value: new THREE.Vector3(...lin(color)) }, uI: { value: intensity }, uS: { value: size } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `${P3} in vec3 position; uniform mat4 projectionMatrix,modelViewMatrix; uniform float uS; out vec2 vQ; void main(){ vec4 mv=modelViewMatrix*vec4(0.,0.,0.,1.); mv.xy+=position.xy*uS; vQ=position.xy*2.; gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `${P3} in vec2 vQ; out vec4 o; uniform vec3 uC; uniform float uI; void main(){ float r=length(vQ); float a=exp(-r*r*8.)+.22*exp(-r*r*1.6); a*=smoothstep(1.,.8,r); o=vec4(uC*uI*a,1.); }` }));
  m.frustumCulled = false; m.renderOrder = 9; return { mesh: m, U };
}

// rounded slab: rounded rectangle w×d in xz, height h along +y, sitting on y=0
export function slab(w, d, h, r, bevel = 0.02) {
  const s = new THREE.Shape(); const x = -w / 2, y = -d / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + d - r); s.quadraticCurveTo(x + w, y + d, x + w - r, y + d);
  s.lineTo(x + r, y + d); s.quadraticCurveTo(x, y + d, x, y + d - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(1e-3, h - bevel * 2), bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 10 });
  g.rotateX(-Math.PI / 2); g.translate(0, bevel, 0); g.computeVertexNormals(); return g;
}
