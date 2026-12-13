// Bookends: the "ordinary slide" shared by the cold open (slide.js) and the finale (return.js).
// A sheet of white paper hanging on two wires in a dark void, lit by one spot from above-front; its text is a glyph field
// so every character can be typed, flicker with grey candidates, lift off as a token tile, or fly away.
import * as THREE from 'three';
import { NOISE } from '@engine/engine/glsl.js';
import { lin } from '@engine/engine/util.js';
import { P3, std } from './kit.js';
import { C } from './palette.js';
import { glyphAtlas, glyphField } from './bookends-glyphs.js';

export const PW = 16, PH = 9; // paper size (world units), local origin = paper centre
// the slide's text; cands = grey candidates that were "considered" for each character (plausible next characters)
export const LINES = [
  { text: '什麼是 AI？', w: 700, size: 1.05, x: -6.55, y: 2.75, cands: [['為', '怎', '誰'], ['樣', '么'], ['叫', '算', '像'], [], ['人', '機', '電'], ['P', 'T'], ['。', '！', '嗎']] },
  { text: '會聊天的程式', w: 400, size: 0.62, x: -5.6, y: 0.75, dot: true, cands: [['能', '可', '是'], ['說', '講', '對'], ['話', '天'], ['機', '小'], ['機', '工', '軟'], ['序', '式']] },
  { text: '看過很多文字', w: 400, size: 0.62, x: -5.6, y: -0.75, dot: true, cands: [['讀', '學', '背'], ['了', '遍'], ['大', '超', '無'], ['少', '量'], ['書', '資', '數'], ['章', '件', '本']] },
  { text: '一次寫一個字', w: 400, size: 0.62, x: -5.6, y: -2.25, dot: true, cands: [['每', '只', '都'], ['步', '口', '個'], ['接', '挑', '想', '出'], ['下', '整'], ['句', '段', '點'], ['詞', '句', '頁']] },
];
const ALL = LINES.map((l) => l.text + l.cands.flat().join('')).join('') + '•1';

// gentle hanging bow of the sheet; must match the GLSL in the paper vertex shader
export const bow = (x, y) => -0.22 * (x / 8) ** 2 + 0.05 * Math.sin(y * 0.8 + x * 0.35) - 0.04 * (1 - y / 4.5);
const BOW_GLSL = 'float bow(vec2 p){ return -.22*pow(p.x/8.,2.)+.05*sin(p.y*.8+p.x*.35)-.04*(1.-p.y/4.5); }';

export const LIGHT = new THREE.Vector3(-4.5, 12.5, 10); // key spot, paper-local
export const FLOOR = -10.5;

export function makeSlide(ctx, { candMax = 4 } = {}) {
  const group = new THREE.Group();
  const atlas = glyphAtlas([{ chars: LINES[0].text + LINES[0].cands.flat().join(''), w: 700 }, { chars: ALL, w: 400 }]);

  // ---- characters in reading order
  const chars = []; let k = 0;
  LINES.forEach((L, li) => {
    let x = L.x, ci = 0;
    if (L.dot) chars.push({ ch: '•', w: 400, x: L.x - 0.62, y: L.y, size: L.size, line: li, k: -1, dot: true, cands: [] });
    for (const ch of L.text) {
      const g = atlas.get(ch, L.w), adv = g.adv * L.size;
      if (ch !== ' ') chars.push({ ch, w: L.w, x: x + adv / 2, y: L.y, size: L.size, line: li, k: k++, li: ci, cands: L.cands[ci] || [] });
      x += adv + (L.w === 700 ? -0.02 : 0.04) * L.size; ci++;
    }
  });
  chars.push({ ch: '1', w: 400, x: 7.15, y: -3.85, size: 0.32, line: 4, k: k++, cands: [], page: true });
  chars.forEach((c, i) => { c.i = i; c.z = bow(c.x, c.y) + 0.03; });
  const N = chars.length, NC = N * candMax;
  const field = glyphField(atlas, N * 2 + NC, { tileColor: lin(C.MODEL).map((v) => v * 3.2), order: 3 });
  group.add(field.group);

  // ---- paper
  const pU = { uLP: { value: LIGHT.clone() }, uKey: { value: new THREE.Vector3(1, 1, 1) }, uAmb: { value: new THREE.Vector3(0.1, 0.1, 0.12) }, uCone: { value: new THREE.Vector2(0.9, 0.97) }, uFlat: { value: 1 }, uRule: { value: 1 }, uCamL: { value: new THREE.Vector3() } };
  const paper = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH, 96, 54), new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: pU, side: THREE.DoubleSide,
    vertexShader: `${P3} in vec3 position; uniform mat4 projectionMatrix,modelViewMatrix; out vec3 vL; out vec3 vN; ${BOW_GLSL}
      void main(){ vec3 p=position; p.z=bow(p.xy); float e=.05; vec3 dx=vec3(e,0.,bow(p.xy+vec2(e,0.))-p.z), dy=vec3(0.,e,bow(p.xy+vec2(0.,e))-p.z); vN=normalize(cross(dx,dy)); vL=p; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`,
    fragmentShader: `${P3} in vec3 vL; in vec3 vN; out vec4 o; uniform vec3 uLP,uKey,uAmb,uCamL; uniform vec2 uCone; uniform float uFlat,uRule; ${NOISE}
      void main(){ vec3 N=normalize(vN); if(!gl_FrontFacing) N=-N; vec3 Lv=uLP-vL; float d=length(Lv); vec3 L=Lv/d; vec3 ax=normalize(-uLP);
        float cone=smoothstep(uCone.x,uCone.y,dot(-L,ax)); float att=pow(length(uLP)/d,2.);
        float fib=vnoise(vL.xy*vec2(40.,9.))*.5+vnoise(vL.xy*90.)*.5; vec3 alb=vec3(.83,.83,.81)*(.975+.035*fib);
        float rule=uRule*smoothstep(.014,.0,abs(vL.y-1.92))*step(abs(vL.x+.2),6.35); alb=mix(alb,vec3(.55,.56,.6),rule*.8);
        float diff=max(dot(N,L),0.); vec3 lit=mix(uKey*diff*att*cone,uKey*.78*(1.-.05*length(vL.xy)/9.),uFlat);
        vec3 c=alb*(lit+uAmb);
        vec2 e=PW_E-abs(vL.xy); float edge=smoothstep(0.,.07,min(e.x,e.y)); c*=mix(.82,1.,edge);
        if(!gl_FrontFacing) c=alb*(uAmb*.6+uKey*.06*cone);
        o=vec4(c,1.); }`.replace('PW_E', `vec2(${(PW / 2).toFixed(2)},${(PH / 2).toFixed(2)})`) }));
  group.add(paper);

  // ---- wires + clips: the sheet hangs in the void
  const wireM = std('#9aa0aa', { roughness: 0.3, metalness: 0.9 }), clipM = std('#1a1b1f', { roughness: 0.45, metalness: 0.6 });
  for (const x of [-6.6, 6.6]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 40, 6), wireM); w.position.set(x, PH / 2 + 20, bow(x, PH / 2)); group.add(w);
    const c = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.42, 0.14), clipM); c.position.set(x, PH / 2 - 0.08, bow(x, PH / 2) + 0.06); group.add(c);
  }
  const spot = new THREE.SpotLight(new THREE.Color(...lin('#fff3e2')), 600, 60, 0.5, 0.6, 2); spot.position.copy(LIGHT); spot.target.position.set(0, 0, 0); group.add(spot, spot.target);
  const hemi = new THREE.HemisphereLight(new THREE.Color(0.05, 0.06, 0.09), new THREE.Color(0.01, 0.01, 0.012), 1); group.add(hemi);

  // ---- floor far below: only the light pool and the sheet's shadow show
  const ax = new THREE.Vector3(0, 0, 0).sub(LIGHT).normalize();
  const fU = { uLP: pU.uLP, uKey: pU.uKey, uCone: pU.uCone, uPool: { value: 1 }, uFogC: { value: new THREE.Vector3(0.004, 0.005, 0.009) } };
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(220, 220), new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: fU,
    vertexShader: `${P3} in vec3 position; uniform mat4 projectionMatrix,modelViewMatrix,modelMatrix; out vec3 vL; out float vZ; void main(){ vL=vec3(position.x,${FLOOR.toFixed(2)},-position.y); vec4 mv=modelViewMatrix*vec4(position,1.); vZ=-mv.z; gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `${P3} in vec3 vL; in float vZ; out vec4 o; uniform vec3 uLP,uKey,uFogC; uniform vec2 uCone; uniform float uPool; ${NOISE} ${BOW_GLSL}
      void main(){ vec3 Lv=uLP-vL; float d=length(Lv); vec3 L=Lv/d; vec3 ax=normalize(-uLP); float cone=smoothstep(uCone.x-.06,uCone.y,dot(-L,ax));
        float s=-vL.z/(uLP.z-vL.z); vec3 h=vL+(uLP-vL)*s; vec2 q=abs(h.xy)-vec2(${(PW / 2).toFixed(2)},${(PH / 2).toFixed(2)}); float sd=length(max(q,0.))+min(max(q.x,q.y),0.);
        float sh=1.-.85*smoothstep(.5,-.6,sd)*step(0.,s)*step(s,1.);
        float n=fbm(vL.xz*.35)*.6+vnoise(vL.xz*3.)*.4; vec3 alb=vec3(.16,.155,.15)*(.6+.6*n);
        vec3 c=alb*uKey*cone*L.y*sh*pow(14./d,2.)*.55*uPool; float fog=1.-exp(-vZ*vZ*.00012); c=mix(c,uFogC,fog); o=vec4(c,1.); }` }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = FLOOR; group.add(floor);

  // ---- light shaft (soft cone) + dust motes lit only inside it
  const H = 30, cone = new THREE.ConeGeometry(Math.tan(Math.acos(0.9)) * H * 1.02, H, 48, 1, true); cone.translate(0, -H / 2, 0);
  const sU = { uI: { value: 0.0 }, uLP: pU.uLP, uKey: pU.uKey, uT: { value: 0 } };
  const shaft = new THREE.Mesh(cone, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: sU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `${P3} in vec3 position,normal; uniform mat4 projectionMatrix,modelViewMatrix,modelMatrix; uniform mat3 normalMatrix; out vec3 vN,vV; out float vH; void main(){ vec4 mv=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal); vV=normalize(-mv.xyz); vH=-position.y; gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `${P3} in vec3 vN,vV; in float vH; out vec4 o; uniform float uI,uT; uniform vec3 uKey; ${NOISE}
      void main(){ float f=pow(abs(dot(normalize(vN),normalize(vV))),2.2); float fall=exp(-vH*.075)*smoothstep(0.,2.5,vH); float n=.75+.5*fbm(vec2(vH*.25-uT*.05,atan(vN.x,vN.z)*2.));
        o=vec4(uKey*uI*.05*f*fall*n,1.); }` }));
  shaft.position.copy(LIGHT); shaft.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), ax); shaft.renderOrder = 6; group.add(shaft);
  const ND = 700, da = new Float32Array(ND * 4); let sd = 7;
  const R = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < ND; i++) da.set([(R() - 0.5) * 26, (R() - 0.5) * 26 + 2, (R() - 0.5) * 22 + 6, R()], i * 4);
  const dg = new THREE.InstancedBufferGeometry(); const qq = new THREE.PlaneGeometry(1, 1); dg.index = qq.index; dg.setAttribute('position', qq.getAttribute('position'));
  dg.setAttribute('iP', new THREE.InstancedBufferAttribute(da, 4)); dg.instanceCount = ND; dg.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  const dU = { uLP: pU.uLP, uKey: pU.uKey, uCone: pU.uCone, uT: sU.uT, uI: { value: 0 } };
  const dust = new THREE.Mesh(dg, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: dU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `${P3} in vec3 position; in vec4 iP; uniform mat4 projectionMatrix,modelViewMatrix; uniform vec3 uLP; uniform vec2 uCone; uniform float uT; out vec2 vQ; out float vB;
      void main(){ vec3 p=iP.xyz+vec3(sin(uT*.13+iP.w*40.)*.8,0.,cos(uT*.11+iP.w*23.)*.6); p.y=mod(iP.y-uT*.12*(.3+iP.w)+11.,26.)-11.;
        vec3 L=normalize(uLP-p); vB=smoothstep(uCone.x-.02,uCone.y,dot(-L,normalize(-uLP)))*step(0.,p.z+.2); vec4 mv=modelViewMatrix*vec4(p,1.); mv.xy+=position.xy*(.035+.05*iP.w); vQ=position.xy*2.; gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `${P3} in vec2 vQ; in float vB; out vec4 o; uniform vec3 uKey; uniform float uI; void main(){ float r=length(vQ); float a=exp(-r*r*5.)*smoothstep(1.,.5,r); o=vec4(uKey*a*(vB*1.6+.04)*uI,1.); }` }));
  dust.frustumCulled = false; dust.renderOrder = 7; group.add(dust);

  // ---- per-frame drawing. fn(c, out): fill out.main / out.cands[j] / out.ghost
  const mk = () => ({ a: 0, r: 0, g: 0, b: 0, add: 0, tile: 0, dx: 0, dy: 0, dz: 0, scale: 1, rot: 0 });
  const out = { main: mk(), ghost: mk(), cands: Array.from({ length: candMax }, mk) };
  const ink = lin('#121318'), grey = lin(C.UNCHOSEN);
  const put = (i, c, ch, w, o, size) => { if (o.a <= 0.001 && o.tile <= 0.001) { field.hide(i); return; } field.set(i, { ch, w, x: c.x + o.dx, y: c.y + o.dy, z: c.z + o.dz, size: size * o.scale, r: o.r, g: o.g, b: o.b, a: o.a, add: o.add, tile: o.tile, rot: o.rot }); };
  return {
    group, chars, field, paper, floor, shaft, dust, pU, fU, sU, dU, atlas, N, ink, grey,
    frame(fn) {
      for (const c of chars) {
        for (const o of [out.main, out.ghost, ...out.cands]) Object.assign(o, mk());
        Object.assign(out.main, { a: 1, r: ink[0], g: ink[1], b: ink[2] });
        fn(c, out);
        put(c.i, c, c.ch, c.w, out.main, c.size);
        put(N + c.i, c, c.ch, c.w, out.ghost, c.size);
        for (let j = 0; j < candMax; j++) { const ch = c.cands[j]; if (ch) put(N * 2 + c.i * candMax + j, c, ch, c.w, out.cands[j], c.size); else field.hide(N * 2 + c.i * candMax + j); }
      }
      field.commit();
    },
    // camera position in paper-local space (for shaders that need it)
    setTime(t) { sU.uT.value = t; },
    // light: key colour*intensity, ambient, flat (0 = spot pool, 1 = even slide light), shaft & dust & pool strength
    light({ key = [1, 1, 1], amb = [0.1, 0.1, 0.12], flat = 0, shaft = 1, dust = 1, pool = 1 } = {}) {
      pU.uKey.value.set(...key); pU.uAmb.value.set(...amb); pU.uFlat.value = flat; sU.uI.value = shaft; dU.uI.value = dust; fU.uPool.value = pool;
      spot.color.setRGB(...key); spot.intensity = 600;
    },
  };
}

// background of the void: near-black with a faint haze where the light falls
export function voidSky({ top = '#020306', mid = '#07090f', glow = '#141018' } = {}) {
  const U = { uTop: { value: new THREE.Vector3(...lin(top)) }, uMid: { value: new THREE.Vector3(...lin(mid)) }, uGlow: { value: new THREE.Vector3(...lin(glow)) }, uK: { value: 1 } };
  const m = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: U, side: THREE.BackSide, depthWrite: false,
    vertexShader: `${P3} in vec3 position; uniform mat4 projectionMatrix,modelViewMatrix; out vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position=p.xyww; }`,
    fragmentShader: `${P3} in vec3 vD; out vec4 o; uniform vec3 uTop,uMid,uGlow; uniform float uK; ${NOISE} void main(){ vec3 d=normalize(vD); vec3 c=mix(uMid,uTop,smoothstep(-.1,.7,d.y)); c+=uGlow*exp(-pow(d.y+.05,2.)*14.)*(.7+.3*fbm(d.xz*3.)); o=vec4(c*uK,1.); }` }));
  m.renderOrder = -100; m.frustumCulled = false;
  return { mesh: m, U };
}
