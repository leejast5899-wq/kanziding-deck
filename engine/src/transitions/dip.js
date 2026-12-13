// dip: the outgoing frame sinks into deep night blue under a closing vignette, then the next one rises from it.
import { COLOR, NOISE } from '../engine/glsl.js';
import { mipSlot } from './common.js';

export const dip = {
  dur: 2.0,
  create({ gfx }) {
    const mA = mipSlot(gfx, 0), mB = mipSlot(gfx, 1);
    const P = gfx.pass(COLOR + NOISE + `uniform sampler2D mA,mB; uniform float p,uAsp;
      vec3 night(vec2 d,float r){ vec3 c=mix(vec3(.0016,.0016,.0022),vec3(.0,.0,.0),ss(0.,1.15,r)); return c; }
      void main(){ vec2 d=(vUv-.5)*vec2(uAsp,1.); float r=length(d*vec2(.86,1.));
        float a=ss(0.,.56,p), b=ss(.44,1.,p);
        vec3 c=night(d,r);
        // outgoing: slow push-in, defocus, cool desaturation, a vignette closing toward the centre
        if(a<1.){ float z=1.+.05*a; vec2 u=.5+(vUv-.5)/z; vec3 ca=textureLod(mA,u,a*a*4.).rgb; ca=mix(ca,vec3(luma(ca))*vec3(.78,.86,1.08),a*.7);
          float R=mix(1.55,-.25,a); float v=1.-ss(R-.45,R+.25,r); ca*=pow(1.-a,1.6); c=mix(c,ca,v*(1.-a*a)); c=max(c,night(d,r)*a); }
        // incoming: rises out of the dark from the centre, settling from a slight push
        if(b>0.){ float z=1.035-.035*b; vec2 u=.5+(vUv-.5)/z; vec3 cb=textureLod(mB,u,(1.-b)*(1.-b)*3.5).rgb; cb=mix(vec3(luma(cb))*vec3(.8,.88,1.06),cb,ss(.2,1.,b));
          float R=mix(-.2,1.7,b); float v=1.-ss(R-.5,R+.3,r); cb*=mix(.15,1.,b); c=mix(c,cb,v*ss(0.,.9,b)); }
        float n=hash12(gl_FragCoord.xy)-.5; c+=n*.0015;
        o=vec4(toSrgb(c),1.); }`, { mA: null, mB: null, p: 0, uAsp: 1 });
    return {
      render({ A, B, p, out }) {
        if (p <= 0) return gfx.copy(A, out);
        if (p >= 1) return gfx.copy(B, out);
        if (p < 0.6) P.u.mA.value = mA.update(A);
        if (p > 0.4) P.u.mB.value = mB.update(B);
        P.u.p.value = p; P.u.uAsp.value = gfx.aspect; P.render(out);
      },
    };
  },
};
