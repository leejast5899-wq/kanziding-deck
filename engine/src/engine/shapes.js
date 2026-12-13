// Overlay vector shapes drawn as SDF quads / strips in logical 1920x1080 coordinates (y down).
import * as THREE from 'three';
import { hex } from './util.js';

const PREMUL = { transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor, glslVersion: THREE.GLSL3 };
const LINC = 'vec3 L(vec3 c){ return uLinear>.5?mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c))*uGain:c; }';
const quadGeo = new THREE.PlaneGeometry(1, 1);

const PV = `precision highp float; in vec3 position; uniform mat4 projectionMatrix,modelViewMatrix; uniform vec4 uRect; uniform float uPad,uRot; out vec2 vP;
void main(){ vec2 h=uRect.zw*.5+uPad; vec2 q=position.xy*2.*h; vP=q; float s=sin(uRot),k=cos(uRot); vec2 p=uRect.xy+uRect.zw*.5+vec2(q.x*k-q.y*s,q.x*s+q.y*k); gl_Position=projectionMatrix*modelViewMatrix*vec4(p,0.,1.); }`;
const PF = `precision highp float; in vec2 vP; out vec4 o; uniform vec4 uRect; uniform vec3 uC0,uC1,uSC,uGC; uniform float uA,uR,uFill,uSW,uSA,uGlow,uGR,uPx,uLinear,uGain,uGradA,uShadow,uDash,uDashT;
${LINC}
float sdr(vec2 p,vec2 b,float r){ vec2 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
void main(){ vec2 h=uRect.zw*.5; float r=min(uR,min(h.x,h.y)); float d=sdr(vP,h,r); float px=uPx;
 float t=clamp(vP.y/max(uRect.w,1.)+.5,0.,1.); vec2 dir=vec2(cos(uGradA),sin(uGradA)); float tg=clamp(dot(vP/max(uRect.zw,vec2(1.)),dir)+.5,0.,1.);
 vec3 fc=L(mix(uC0,uC1,tg)); float fa=uFill*smoothstep(px,-px,d);
 vec4 c=vec4(fc*fa,fa);
 if(uSW>0.){ float sa=uSA*smoothstep(uSW*.5+px,uSW*.5-px,abs(d)); if(uDash>0.){ float per=uDash; float s=atan(vP.y,vP.x)*length(h); float u=abs(vP.x)/h.x>abs(vP.y)/h.y?vP.y:vP.x; float f=fract((u+uDashT)/per); sa*=step(f,.55); } c=c*(1.-sa)+vec4(L(uSC)*sa,sa); }
 if(uGlow>0.){ float g=uGlow*exp(-max(d,0.)/max(uGR,1.)); c+=vec4(L(uGC)*g*(1.-c.a),0.); }
 if(uShadow>0.){ float sd=sdr(vP-vec2(0.,uRect.w*.04+6.),h,r); float s=uShadow*(1.-smoothstep(-20.,uRect.w*.18+30.,sd))*(1.-c.a); c+=vec4(0.,0.,0.,s); }
 o=c*uA; }`;

export class Panel {
  constructor({ x = 0, y = 0, w = 100, h = 100, r = 0, color = '#ffffff', color2 = null, gradAngle = Math.PI / 2, fill = 1, stroke = null, strokeW = 0, strokeA = 1, glow = 0, glowColor = null, glowR = 30, shadow = 0, order = 0, alpha = 1, pad = null } = {}) {
    const u = { uRect: { value: new THREE.Vector4(x, y, w, h) }, uPad: { value: pad ?? Math.max(4, glow ? glowR * 4 : 0, shadow ? h * 0.3 + 40 : 0) }, uRot: { value: 0 },
      uC0: { value: new THREE.Vector3(...hex(color)) }, uC1: { value: new THREE.Vector3(...hex(color2 || color)) }, uSC: { value: new THREE.Vector3(...hex(stroke || color)) }, uGC: { value: new THREE.Vector3(...hex(glowColor || stroke || color)) },
      uA: { value: alpha }, uR: { value: r }, uFill: { value: fill }, uSW: { value: strokeW }, uSA: { value: strokeA }, uGlow: { value: glow }, uGR: { value: glowR }, uPx: { value: 0.75 }, uLinear: { value: 0 }, uGain: { value: 1 }, uGradA: { value: gradAngle }, uShadow: { value: shadow }, uDash: { value: 0 }, uDashT: { value: 0 } };
    this.u = u; this.mat = new THREE.RawShaderMaterial({ vertexShader: PV, fragmentShader: PF, uniforms: u, ...PREMUL });
    this.mesh = new THREE.Mesh(quadGeo, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = order; this.alpha(alpha);
  }
  set(x, y, w, h, rot = 0) { this.u.uRect.value.set(x, y, w, h); this.u.uRot.value = rot; return this; }
  alpha(a) { this.u.uA.value = a; this.mesh.visible = a > 1e-3; return this; }
  color(c, c2) { this.u.uC0.value.set(...hex(c)); this.u.uC1.value.set(...hex(c2 || c)); return this; }
  hdr(gain = 1) { this.u.uLinear.value = 1; this.u.uGain.value = gain; return this; }
  opt(o) { const A = { strokeA: 'uSA', strokeW: 'uSW', glowR: 'uGR', radius: 'uR' }; for (const k in o) { const key = A[k] || 'u' + k[0].toUpperCase() + k.slice(1); if (this.u[key]) this.u[key].value = o[k]; } return this; }
}

const SV = `precision highp float; in vec3 position; in vec2 aS; uniform mat4 projectionMatrix,modelViewMatrix; uniform float uW; out vec2 vS; out float vSide;
in vec2 aN; void main(){ vS=aS; vSide=position.z; vec2 p=position.xy+aN*uW*.5*position.z; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,0.,1.); }`;
const SF = `precision highp float; in vec2 vS; in float vSide; out vec4 o; uniform vec3 uC,uHC; uniform float uA,uDraw,uFrom,uW,uDash,uDashT,uHead,uLinear,uGain,uFadeTail;
${LINC}
void main(){ float s=vS.x; if(s>uDraw||s<uFrom) discard; float e=1.-abs(vSide); float px=fwidth(vSide)*1.2; float a=smoothstep(0.,px+1e-4,e);
 if(uDash>0.){ float f=fract((s*vS.y+uDashT)/uDash); a*=smoothstep(.0,.08,f)*smoothstep(.62,.54,f); }
 if(uFadeTail>0.) a*=smoothstep(uFrom,uFrom+uFadeTail,s);
 vec3 c=L(uC); float hd=uHead*exp(-(uDraw-s)*vS.y/max(uW*3.,1.)); c=mix(c,L(uHC),clamp(hd,0.,1.)); c*=1.+hd*.6;
 o=vec4(c*a*uA,a*uA); }`;

export class Stroke {
  constructor(points = [], { width = 4, color = '#ffffff', headColor = null, head = 0, order = 1, dash = 0, alpha = 1 } = {}) {
    this.u = { uW: { value: width }, uC: { value: new THREE.Vector3(...hex(color)) }, uHC: { value: new THREE.Vector3(...hex(headColor || color)) }, uA: { value: alpha }, uDraw: { value: 1 }, uFrom: { value: 0 }, uDash: { value: dash }, uDashT: { value: 0 }, uHead: { value: head }, uLinear: { value: 0 }, uGain: { value: 1 }, uFadeTail: { value: 0 } };
    this.mat = new THREE.RawShaderMaterial({ vertexShader: SV, fragmentShader: SF, uniforms: this.u, ...PREMUL });
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = order;
    if (points.length) this.points(points);
  }
  points(pts) {
    const n = pts.length, pos = new Float32Array(n * 6), nor = new Float32Array(n * 4), s = new Float32Array(n * 4), idx = [];
    let L = 0; const acc = [0];
    for (let i = 1; i < n; i++) { L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); acc.push(L); }
    for (let i = 0; i < n; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], c = pts[i];
      let tx = b[0] - a[0], ty = b[1] - a[1]; const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl;
      let nx = -ty, ny = tx, m = 1;
      if (i > 0 && i < n - 1) { const t1x = c[0] - a[0], t1y = c[1] - a[1], l1 = Math.hypot(t1x, t1y) || 1; const dot = (-t1y / l1) * nx + (t1x / l1) * ny; m = Math.min(2.5, 1 / Math.max(0.3, dot)); }
      for (let k = 0; k < 2; k++) {
        const j = i * 2 + k, side = k ? 1 : -1;
        pos.set([c[0], c[1], side], j * 3); nor.set([nx * m, ny * m], j * 2); s.set([L ? acc[i] / L : 0, L], j * 2);
      }
      if (i < n - 1) { const j = i * 2; idx.push(j, j + 1, j + 2, j + 1, j + 3, j + 2); }
    }
    const g = this.mesh.geometry; g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aN', new THREE.BufferAttribute(nor, 2)); g.setAttribute('aS', new THREE.BufferAttribute(s, 2)); g.setIndex(idx);
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e7); this.length = L; return this;
  }
  draw(to, from = 0) { this.u.uDraw.value = to; this.u.uFrom.value = from; this.mesh.visible = to > from && this.u.uA.value > 1e-3; return this; }
  alpha(a) { this.u.uA.value = a; this.mesh.visible = a > 1e-3 && this.u.uDraw.value > this.u.uFrom.value; return this; }
  color(c) { this.u.uC.value.set(...hex(c)); return this; }
  hdr(gain = 1) { this.u.uLinear.value = 1; this.u.uGain.value = gain; return this; }
}

// textured quad (e.g. a canvas drawing) in logical coordinates
const IF = `precision highp float; in vec2 vP; out vec4 o; uniform vec4 uRect; uniform sampler2D tA; uniform float uA,uLinear,uGain,uR; ${LINC}
float sdr(vec2 p,vec2 b,float r){ vec2 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
void main(){ vec2 uv=vP/uRect.zw+.5; vec4 t=texture(tA,uv); float m=uR>0.?smoothstep(.8,-.8,sdr(vP,uRect.zw*.5,uR)):1.; o=vec4(L(t.rgb)*t.a,t.a)*uA*m; }`;
export class Img {
  constructor(tex, { x = 0, y = 0, w = 100, h = 100, order = 0, alpha = 1, r = 0 } = {}) {
    this.u = { uRect: { value: new THREE.Vector4(x, y, w, h) }, uPad: { value: 0 }, uRot: { value: 0 }, tA: { value: tex }, uA: { value: alpha }, uLinear: { value: 0 }, uGain: { value: 1 }, uR: { value: r } };
    this.mat = new THREE.RawShaderMaterial({ vertexShader: PV, fragmentShader: IF, uniforms: this.u, ...PREMUL });
    this.mesh = new THREE.Mesh(quadGeo, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = order;
  }
  set(x, y, w, h, rot = 0) { this.u.uRect.value.set(x, y, w, h); this.u.uRot.value = rot; return this; }
  alpha(a) { this.u.uA.value = a; this.mesh.visible = a > 1e-3; return this; }
}
