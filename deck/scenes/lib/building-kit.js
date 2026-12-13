// Helpers shared by the `building` scenes (bodies, keys, wall): architectural glass boxes, the glowing model core,
// soft contact shadows. All pure build-time constructors; animate through the returned uniforms.
import * as THREE from 'three';
import { NOISE } from '@engine/engine/glsl.js';
import { P3, V } from './kit.js';

const VS_OBJ = `${P3} in vec3 position,normal; uniform mat4 projectionMatrix,viewMatrix,modelMatrix; out vec3 vO,vW,vN;
  void main(){ vO=position; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*w; }`;

// Glass box: faint tinted body, fresnel sheen, bright architectural edges. size = [w,h,d].
export function glassBox(size, { tint = '#8fb8ff', edge = '#d8ecff', edgeI = 2.4, body = 0.035, fres = 0.5, ew = 0.035, fogC = null, fogD = 0 } = {}) {
  const [w, h, d] = size;
  const U = { uH: { value: new THREE.Vector3(w / 2, h / 2, d / 2) }, uTint: { value: V(tint) }, uEdge: { value: V(edge, edgeI) }, uBody: { value: body }, uFres: { value: fres }, uEW: { value: ew }, uA: { value: 1 },
    uFogC: { value: fogC || new THREE.Color(0, 0, 0) }, uFogD: { value: fogD }, uGlowP: { value: new THREE.Vector3(0, -99, 0) }, uGlowC: { value: new THREE.Color(0, 0, 0) } };
  const m = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: VS_OBJ,
    fragmentShader: `${P3} in vec3 vO,vW,vN; out vec4 o; uniform vec3 uH,uTint,uEdge,uFogC,uGlowP,uGlowC,cameraPosition; uniform float uBody,uFres,uEW,uA,uFogD;
      void main(){ vec3 dd=uH-abs(vO); float mn=min(dd.x,min(dd.y,dd.z)), mx=max(dd.x,max(dd.y,dd.z)); float mid=dd.x+dd.y+dd.z-mn-mx;
        float edge=smoothstep(uEW,uEW*.15,mid); vec3 V=normalize(cameraPosition-vW); vec3 N=normalize(vN); float fr=pow(1.-abs(dot(N,V)),3.);
        float streak=exp(-pow((vW.x*.7+vW.y-vW.z*.3)*.9-1.,2.)*3.)*.05+exp(-pow((vW.x*.7+vW.y-vW.z*.3)*1.6-6.,2.)*6.)*.03;
        float gl=1./(1.+dot(vW-uGlowP,vW-uGlowP)*.35);
        vec3 c=uTint*(uBody+fr*uFres*.35+streak)+uEdge*edge+uGlowC*gl*(.05+edge*.6);
        float a=clamp(uBody*1.6+fr*uFres*.25+edge*.8,0.,1.);
        float z=length(vW-cameraPosition); float f=1.-exp(-uFogD*uFogD*z*z); c*=1.-f; a*=1.-f*.5;
        o=vec4(c*uA,a*uA); }` });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); mesh.renderOrder = 5;
  return { mesh, U };
}

// The model core: a glowing sphere with slow inner noise, a halo sprite and a point light.
// set(power, dim): power scales brightness, dim 0..1 drains colour to grey.
export function makeCore({ r = 0.5, color = '#5fd4e6', light = 14, halo = 3.2, seed = 0 } = {}) {
  const g = new THREE.Group();
  const U = { uC: { value: V(color) }, uI: { value: 1 }, uDim: { value: 0 }, uT: { value: 0 }, uSeed: { value: seed } };
  const m = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: U,
    vertexShader: VS_OBJ,
    fragmentShader: `${P3} in vec3 vO,vW,vN; out vec4 o; uniform vec3 uC,cameraPosition; uniform float uI,uDim,uT,uSeed; ${NOISE}
      void main(){ vec3 V=normalize(cameraPosition-vW); vec3 N=normalize(vN); float nv=max(dot(N,V),0.);
        vec3 q=normalize(vO)*2.2; float n=fbm(q+vec3(uT*.25+uSeed,uT*.18,-uT*.21)); float n2=fbm(q*2.3-vec3(uT*.4)+n*1.5);
        float core=pow(nv,1.6); float filament=smoothstep(.45,.75,n2);
        vec3 deep=uC*.35, hot=mix(uC,vec3(1.),.55);
        vec3 c=mix(deep,hot,core*.7+filament*.5)*(1.6+4.5*core+3.*filament);
        c+=uC*pow(1.-nv,2.5)*3.;
        vec3 grey=vec3(dot(c,vec3(.3,.5,.2)))*vec3(.55,.58,.62)*.12;
        o=vec4(mix(c*uI,grey,uDim),1.); }` });
  const s = new THREE.Mesh(new THREE.SphereGeometry(r, 40, 24), m); g.add(s);
  const HU = { uC: { value: V(color) }, uI: { value: 1 }, uS: { value: halo } };
  const hm = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: HU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `${P3} in vec3 position; uniform mat4 projectionMatrix,modelViewMatrix; uniform float uS; out vec2 vQ; void main(){ vec4 mv=modelViewMatrix*vec4(0.,0.,0.,1.); mv.xy+=position.xy*uS; vQ=position.xy*2.; gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `${P3} in vec2 vQ; out vec4 o; uniform vec3 uC; uniform float uI; void main(){ float r=length(vQ); float a=exp(-r*r*9.)*.9+exp(-r*r*2.2)*.22; a*=smoothstep(1.,.75,r); o=vec4(uC*a*uI,1.); }` });
  const h = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), hm); h.renderOrder = 9; h.frustumCulled = false; g.add(h);
  const L = new THREE.PointLight(V(color), light, 0, 2); g.add(L);
  return {
    g, U, light: L,
    set(power, dim = 0, t = 0) { U.uI.value = power; U.uDim.value = dim; U.uT.value = t; const k = power * (1 - dim); HU.uI.value = k * 1.8; L.intensity = light * k; g.visible = power > 0.002; },
  };
}

// Soft elliptical contact shadow (multiply). Lay it on the floor under an object.
export function contact(w, d, { strength = 0.7, y = 0.012 } = {}) {
  const U = { uS: { value: strength } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: U, transparent: true, depthWrite: false, blending: THREE.MultiplyBlending, premultipliedAlpha: true,
    vertexShader: `${P3} in vec3 position; in vec2 uv; uniform mat4 projectionMatrix,modelViewMatrix; out vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `${P3} in vec2 vUv; out vec4 o; uniform float uS; void main(){ vec2 d=(vUv-.5)*2.; float a=smoothstep(1.,.1,length(d)); o=vec4(vec3(1.-uS*a*a),1.); }` }));
  m.rotation.x = -Math.PI / 2; m.position.y = y; m.renderOrder = 2;
  return { mesh: m, U };
}
