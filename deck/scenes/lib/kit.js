// Small helpers shared by the scene worlds: lighting + fog that custom shaders can match, a per-beat camera rig.
import * as THREE from 'three';
import { lin, E, lerp } from '@engine/engine/util.js';

const V = (h, k = 1) => new THREE.Color(...lin(h)).multiplyScalar(k);

// Adds hemisphere + sun + exp2 fog to `scene`; returns uniforms custom shaders can use with LIT_GLSL.
export function lights(scene, { sky = '#7d8cff', ground = '#2a1f1c', sun = '#ffcf9a', sunI = 2.2, hemiI = 0.7, dir = [0.4, 0.35, -0.8], fog = '#c99a8c', density = 0.012 } = {}) {
  const d = new THREE.Vector3(...dir).normalize();
  const hemi = new THREE.HemisphereLight(V(sky), V(ground), hemiI); scene.add(hemi);
  const sl = new THREE.DirectionalLight(V(sun), sunI); sl.position.copy(d).multiplyScalar(100); scene.add(sl); scene.add(sl.target);
  scene.fog = new THREE.FogExp2(V(fog), density);
  const U = { uSunDir: { value: d }, uSunC: { value: V(sun, sunI) }, uSkyC: { value: V(sky, hemiI) }, uGndC: { value: V(ground, hemiI) }, uFogC: { value: scene.fog.color }, uFogD: { value: density }, uCam: { value: new THREE.Vector3() }, uT: { value: 0 } };
  return { U, hemi, sun: sl, fog: scene.fog, setFog(c, dd) { scene.fog.color.copy(V(c)); scene.fog.density = dd; U.uFogD.value = dd; } };
}
export const LIT_GLSL = `
uniform vec3 uSunDir,uSunC,uSkyC,uGndC,uFogC,uCam; uniform float uFogD,uT;
vec3 shade(vec3 alb,vec3 N,vec3 P){ vec3 V=normalize(uCam-P); float d=max(dot(N,uSunDir),0.); vec3 amb=mix(uGndC,uSkyC,N.y*.5+.5);
  vec3 c=alb*(amb+uSunC*d); vec3 H=normalize(uSunDir+V); c+=uSunC*pow(max(dot(N,H),0.),40.)*.08; float fr=pow(1.-max(dot(N,V),0.),4.); c+=uSkyC*fr*.25; return c; }
vec3 fogit(vec3 c,vec3 P){ float z=length(P-uCam); float f=1.-exp(-uFogD*uFogD*z*z); return mix(c,uFogC,clamp(f,0.,1.)); }
`;
export const P3 = 'precision highp float; precision highp int;';

// Camera rig: keys[b] = { p:[x,y,z], t:[x,y,z], fov? }. Moves to key b over `ease` seconds once beat b starts;
// `drift(s, cam)` may add slow motion. Pure function of beat state.
export function rig(cam, keys, { ease = 2.4, drift = null, enter = null } = {}) {
  const P = new THREE.Vector3(), T = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
  return (s) => {
    P.set(...keys[0].p); T.set(...keys[0].t); let fov = keys[0].fov || cam.fov;
    for (let i = 1; i < keys.length && i < s.n; i++) { const k = s.k(i, 0, keys[i].ease ?? ease, E.io3); if (k <= 0) continue; P.lerp(a.set(...keys[i].p), k); T.lerp(b.set(...keys[i].t), k); if (keys[i].fov) fov = lerp(fov, keys[i].fov, k); }
    if (enter) enter(s, P, T);
    if (drift) drift(s, P, T);
    cam.position.copy(P); cam.lookAt(T); if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); }
  };
}
export const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color: V(color), roughness: 0.6, metalness: 0, ...o });
export const glow = (color, k = 4) => new THREE.MeshBasicMaterial({ color: V(color, k), fog: false });
export { V };
