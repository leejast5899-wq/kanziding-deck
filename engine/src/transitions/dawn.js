// dawn: light floods in. The outgoing frame over-exposes into a warm gold haze with large soft bokeh drifting
// upward; the haze clears onto the incoming frame, whose own bright areas glow first as it appears.
import { COLOR, NOISE } from '../engine/glsl.js';
import { mipSlot, lin, s5 } from './common.js';

export const dawn = {
  dur: 3.0,
  create({ gfx }) {
    const mA = mipSlot(gfx, 0), mB = mipSlot(gfx, 1);
    const P = gfx.pass(COLOR + NOISE + `uniform sampler2D tA,tB,mA,mB; uniform float p,uAsp,uKa,uKb,uE,uSw,uIn,uOut;
      vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
      vec3 hi(sampler2D t){ vec3 g=textureLod(t,vUv,4.).rgb*.6+textureLod(t,vUv,5.5).rgb*.4+textureLod(t,vUv,7.).rgb*.5; return max(g-.32,0.)*2.2; }
      void main(){ vec2 q=(vUv-.5)*vec2(uAsp,1.);
        vec3 a=toLin(clamp(texture(tA,vUv).rgb,0.,1.)), b=toLin(clamp(texture(tB,vUv).rgb,0.,1.));
        vec3 ca=a*mix(vec3(1.),vec3(1.2,.95,.66),uKa)*(1.+1.4*uKa*uKa)+hi(mA)*vec3(1.1,.95,.75)*2.2*uKa;
        vec3 cb=b*mix(vec3(1.),vec3(1.15,.97,.75),uKb)*(1.+1.4*uKb*uKb)+hi(mB)*vec3(1.1,.95,.75)*2.6*uKb;
        ca=mix(ca,vec3(luma(ca))*vec3(1.3,.98,.62),uKa*.8); cb=mix(cb,vec3(luma(cb))*vec3(1.3,.98,.62),uKb*.8);
        vec3 c=mix(ca,cb,uSw); float k=max(uKa,uKb); c=mix(c,aces(c*1.1),k);
        // the haze: amber above, gold below, brightest low and right where the sun would rise
        vec2 sp=vec2(.30*uAsp,-.42); float sun=exp(-length((q-sp)*vec2(.65,1.))*1.8);
        vec2 ds=q-sp; float ang=atan(ds.y,ds.x); float rays=pow(vnoise(vec2(ang*9.,p*1.5)),3.)*.9+pow(vnoise(vec2(ang*23.,3.-p)),4.)*.6;
        vec3 haze=mix(vec3(.78,.40,.17)*.75,vec3(1.,.70,.38)*.88,ss(-.5,.45,-q.y));
        haze=mix(haze,vec3(1.,.90,.66),ss(.15,.9,sun)); haze+=vec3(1.,.78,.45)*rays*sun*.35;
        float E=uE; c=mix(c,haze,E*(.80+.15*sun));
        // bokeh, drifting up through the haze
        vec3 bk=vec3(0.);
        for(int i=0;i<38;i++){ float fi=float(i); vec2 h=hash21(fi*3.17+1.), h2=hash21(fi*7.31+5.);
          float r=mix(.03,.105,h.y*h.y); vec2 c0=vec2((h.x-.5)*uAsp*1.08,mix(-.78,.40,h2.x)); vec2 ctr=c0+vec2((h2.y-.5)*.08,.22+.42*h2.y)*p;
          float dd=length(q-ctr)/r; if(dd>1.05) continue;
          float disc=ss(1.,.92,dd)*(.55+.45*ss(.5,.97,dd)); vec3 col=mix(vec3(1.,.58,.26),vec3(1.,.88,.66),h2.y)*(.35+.65*fract(h.x*13.7));
          bk+=col*disc; }
        c+=bk*E*.5; c=c/(1.+max(c-.85,0.)*1.2);
        c=mix(a,c,uIn); c=mix(c,b,uOut);
        o=vec4(toSrgb(c),1.); }`, { tA: null, tB: null, mA: null, mB: null, p: 0, uAsp: 1, uKa: 0, uKb: 0, uE: 0, uSw: 0, uIn: 0, uOut: 0 });
    return {
      render({ A, B, p, out }) {
        if (p <= 0) return gfx.copy(A, out);
        if (p >= 1) return gfx.copy(B, out);
        const U = P.u;
        U.mA.value = mA.update(A); U.mB.value = mB.update(B);
        U.tA.value = A.texture; U.tB.value = B.texture; U.p.value = p; U.uAsp.value = gfx.aspect;
        U.uKa.value = s5(lin(p, 0, 0.48)); U.uKb.value = 1 - s5(lin(p, 0.52, 1));
        U.uE.value = s5(lin(p, 0.08, 0.44)) * (1 - s5(lin(p, 0.54, 0.94)));
        U.uSw.value = s5(lin(p, 0.44, 0.56)); U.uIn.value = s5(lin(p, 0, 0.08)); U.uOut.value = s5(lin(p, 0.9, 1));
        P.render(out);
      },
    };
  },
};
