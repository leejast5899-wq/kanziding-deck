// match: a graphic match cut. The outgoing frame pushes in on one point (cut.from, e.g. the bird's eye) while the incoming
import * as THREE from 'three';
// frame pulls back from its matching point (cut.to, e.g. the sun); the two shapes overlap on screen as the picture changes.
import { COLOR } from '../engine/glsl.js';
export const match = {
  dur: 1.6,
  create({ gfx }) {
    const P = gfx.pass(COLOR + `uniform sampler2D tA,tB; uniform float p; uniform vec2 uF,uT;
      void main(){ float k=smoothstep(.36,.64,p); vec2 c=mix(uF,uT,smoothstep(.2,.8,p));
        float zA=1.+pow(p,2.2)*7., zB=1.+pow(1.-p,2.2)*7.;
        vec3 a=toLin(clamp(texture(tA,uF+(vUv-c)/zA).rgb,0.,1.)), b=toLin(clamp(texture(tB,uT+(vUv-c)/zB).rgb,0.,1.));
        vec3 col=mix(a,b,k); float fl=exp(-pow((p-.5)*5.,2.)); col+=vec3(1.,.9,.75)*fl*.08*exp(-length(vUv-c)*4.);
        o=vec4(toSrgb(col),1.); }`, { tA: null, tB: null, p: 0, uF: new THREE.Vector2(0.5, 0.5), uT: new THREE.Vector2(0.5, 0.5) });
    return {
      render({ A, B, p, out, b }) {
        if (p <= 0) return gfx.copy(A, out); if (p >= 1) return gfx.copy(B, out);
        const cut = (b && b.def && b.def.cut) || {}; const f = cut.from || [0.5, 0.5], t = cut.to || [0.5, 0.5];
        P.u.uF.value.set(f[0], 1 - f[1]); P.u.uT.value.set(t[0], 1 - t[1]);
        P.u.tA.value = A.texture; P.u.tB.value = B.texture; P.u.p.value = p; P.render(out);
      },
    };
  },
};
