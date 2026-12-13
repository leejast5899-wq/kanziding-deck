// blackout: a theatre lighting cue. The outgoing frame dims to true black (fast at the end, like a
// dimmer curve), holds a beat of black, and the incoming scene — which opens on its own blackout
// chapter card — is simply revealed. dur is short inside an act; use 'dip' for act breaks.
import { COLOR } from '../engine/glsl.js';

export const blackout = {
  dur: 1.3,
  create({ gfx }) {
    const P = gfx.pass(COLOR + `uniform sampler2D tA,tB; uniform float p;
      void main(){ vec3 a=toLin(clamp(texture(tA,vUv).rgb,0.,1.)), b=toLin(clamp(texture(tB,vUv).rgb,0.,1.));
        float da=1.-smoothstep(0.,.55,p); da=da*da*(3.-2.*da); da*=da;          // dimmer: lingers, then drops
        float db=smoothstep(.7,1.,p);                                            // a held black before B
        o=vec4(toSrgb(a*da+b*db),1.); }`, { tA: null, tB: null, p: 0 });
    return {
      render({ A, B, p, out }) {
        if (p <= 0) return gfx.copy(A, out);
        if (p >= 1) return gfx.copy(B, out);
        P.u.tA.value = A.texture; P.u.tB.value = B.texture; P.u.p.value = p; P.render(out);
      },
    };
  },
};
