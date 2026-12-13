// fade: smoothstep crossfade in linear light.
import { COLOR } from '../engine/glsl.js';

export const fade = {
  dur: 0.8,
  create({ gfx }) {
    const P = gfx.pass(COLOR + `uniform sampler2D tA,tB; uniform float p;
      void main(){ vec3 a=toLin(clamp(texture(tA,vUv).rgb,0.,1.)), b=toLin(clamp(texture(tB,vUv).rgb,0.,1.)); float k=p*p*(3.-2.*p); o=vec4(toSrgb(mix(a,b,k)),1.); }`,
    { tA: null, tB: null, p: 0 });
    return {
      render({ A, B, p, out }) {
        if (p <= 0) return gfx.copy(A, out);
        if (p >= 1) return gfx.copy(B, out);
        P.u.tA.value = A.texture; P.u.tB.value = B.texture; P.u.p.value = p; P.render(out);
      },
    };
  },
};
