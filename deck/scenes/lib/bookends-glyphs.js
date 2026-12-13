// Bookends helper: a canvas glyph atlas + an instanced field of 3D glyphs (each with an optional token tile behind it).
// Every glyph is set per frame from JS (pure function of beat state), so it can type, flicker, glow, lift and fly.
import * as THREE from 'three';
import { fontCss } from '@engine/engine/text.js';
import { P3 } from './kit.js';

// specs: [{ chars, weight }]. get(ch, weight) → { u, v, du, dv, adv } (adv in em).
export function glyphAtlas(specs, { px = 112, font = 'sans' } = {}) {
  const list = [];
  for (const { chars, weight = 500 } of specs) for (const ch of new Set([...chars])) if (ch.trim()) list.push([ch, weight]);
  const cell = Math.round(px * 1.3), cols = 24, rows = Math.ceil(list.length / cols);
  const cv = document.createElement('canvas'); cv.width = cols * cell; cv.height = Math.max(1, rows) * cell;
  const c = cv.getContext('2d'); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
  const map = new Map();
  list.forEach(([ch, w], i) => {
    const x = (i % cols) * cell, y = Math.floor(i / cols) * cell; c.font = fontCss(w, px, font);
    c.fillText(ch, x + cell / 2, y + cell / 2 + px * 0.38);
    map.set(w + '|' + ch, { u: x / cv.width, v: y / cv.height, du: cell / cv.width, dv: cell / cv.height, adv: c.measureText(ch).width / px });
  });
  const tex = new THREE.CanvasTexture(cv); tex.flipY = false; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.anisotropy = 8; tex.needsUpdate = true;
  const sp = { adv: 0.3, u: 0, v: 0, du: 0, dv: 0 };
  return { tex, cell: cell / px, get: (ch, w = 500) => (ch === ' ' ? sp : map.get(w + '|' + ch) || map.get('500|' + ch) || sp) };
}

const VS = `${P3} in vec3 position; in vec4 iP,iU,iC,iX; uniform mat4 projectionMatrix,modelViewMatrix; uniform float uCell,uTile; out vec2 vUv,vQ; out vec4 vC,vX; out float vFog;
void main(){ vec2 q=position.xy; float s=iP.w*(uTile>.5?1.12:uCell); float r=iX.z; vec2 qr=vec2(q.x*cos(r)-q.y*sin(r),q.x*sin(r)+q.y*cos(r))*s;
  vec4 mv=modelViewMatrix*vec4(iP.xyz+vec3(qr,uTile>.5?-.012*iP.w:0.),1.); vUv=iU.xy+vec2(q.x+.5,.5-q.y)*iU.zw; vQ=q; vC=iC; vX=iX; vFog=-mv.z;
  if((uTile>.5?iX.y:iC.a)<.003) mv=vec4(0.,0.,1e5,1.); gl_Position=projectionMatrix*mv; }`;
const FS = `${P3} in vec2 vUv,vQ; in vec4 vC,vX; in float vFog; out vec4 o; uniform sampler2D tA; uniform float uFogD; uniform vec3 uFogC;
void main(){ float a=texture(tA,vUv).a*vC.a; if(a<.002) discard; float f=1.-exp(-uFogD*uFogD*vFog*vFog); vec3 c=mix(vC.rgb,uFogC*(1.-vX.x),f*.85);
  o=vec4(c*a,a*(1.-vX.x)); }`;
const TS = `${P3} in vec2 vUv,vQ; in vec4 vC,vX; in float vFog; out vec4 o; uniform vec3 uTileC; uniform float uFogD;
float sdr(vec2 p,vec2 b,float r){ vec2 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
void main(){ float d=sdr(vQ,vec2(.46),.1); float m=smoothstep(.012,-.006,d); if(m<.002) discard; float rim=exp(-abs(d)*38.)*1.4+exp(-abs(d)*9.)*.25;
  float g=.55+.45*(.5-vQ.y); float f=exp(-uFogD*uFogD*vFog*vFog); vec3 c=uTileC*(.10*g+rim)*vX.y*f; o=vec4(c*m,m*vX.y*.35); }`;

// n glyph instances. set(i, {x,y,z,size,ch,w,r,g,b,a,add,tile,rot}); commit() once per frame.
export function glyphField(atlas, n, { tileColor = [0.37, 1.0, 1.2], fogD = 0, fogC = [0, 0, 0], order = 3 } = {}) {
  const geo = new THREE.InstancedBufferGeometry(); const q = new THREE.PlaneGeometry(1, 1); geo.index = q.index; geo.setAttribute('position', q.getAttribute('position'));
  const arr = new Float32Array(n * 16); const ib = new THREE.InstancedInterleavedBuffer(arr, 16, 1); ib.setUsage(THREE.DynamicDrawUsage);
  ['iP', 'iU', 'iC', 'iX'].forEach((k, i) => geo.setAttribute(k, new THREE.InterleavedBufferAttribute(ib, 4, i * 4)));
  geo.instanceCount = n; geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
  const U = { tA: { value: atlas.tex }, uCell: { value: atlas.cell }, uTile: { value: 0 }, uFogD: { value: fogD }, uFogC: { value: new THREE.Vector3(...fogC) }, uTileC: { value: new THREE.Vector3(...tileColor) } };
  const blend = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide, glslVersion: THREE.GLSL3 };
  const glyphs = new THREE.Mesh(geo, new THREE.RawShaderMaterial({ uniforms: U, vertexShader: VS, fragmentShader: FS, ...blend }));
  const tiles = new THREE.Mesh(geo, new THREE.RawShaderMaterial({ uniforms: { ...U, uTile: { value: 1 } }, vertexShader: VS, fragmentShader: TS, ...blend }));
  glyphs.frustumCulled = tiles.frustumCulled = false; tiles.renderOrder = order; glyphs.renderOrder = order + 1;
  const group = new THREE.Group(); group.add(tiles, glyphs);
  return {
    group, U, glyphs, tiles, n,
    set(i, o) {
      const g = atlas.get(o.ch, o.w), k = i * 16;
      arr[k] = o.x; arr[k + 1] = o.y; arr[k + 2] = o.z || 0; arr[k + 3] = o.size;
      arr[k + 4] = g.u; arr[k + 5] = g.v; arr[k + 6] = g.du; arr[k + 7] = g.dv;
      arr[k + 8] = o.r; arr[k + 9] = o.g; arr[k + 10] = o.b; arr[k + 11] = o.a;
      arr[k + 12] = o.add || 0; arr[k + 13] = o.tile || 0; arr[k + 14] = o.rot || 0; arr[k + 15] = 0;
    },
    hide(i) { arr[i * 16 + 11] = 0; arr[i * 16 + 13] = 0; },
    commit() { ib.needsUpdate = true; },
  };
}
