// flare: an anamorphic lens flare sweeps across; at its peak the frame burns out to warm light and the next scene comes up.
import { COLOR, HASH } from '../engine/glsl.js';

export const flare = {
  dur: 1.7,
  create({ gfx }) {
    const P = gfx.pass(COLOR + HASH + `uniform sampler2D tA,tB; uniform float p,uAsp;
      void main(){ vec2 asp=vec2(uAsp,1.); vec3 a=toLin(clamp(texture(tA,vUv).rgb,0.,1.)), b=toLin(clamp(texture(tB,vUv).rgb,0.,1.));
        float m=smoothstep(.42,.6,p); vec3 c=mix(a,b,m);
        float f=exp(-pow((p-.5)/.17,2.)); vec2 src=mix(vec2(-.75,.18),vec2(.75,.02),smoothstep(0.,1.,p))*asp*.5*2.; vec2 q=(vUv-.5)*asp;
        vec2 dq=q-src*.5; float streak=exp(-abs(dq.y)*55.)*exp(-abs(dq.x)*1.1); float core=exp(-dot(dq,dq)*28.);
        vec3 fl=vec3(1.,.72,.45)*core*3.+vec3(.55,.75,1.)*streak*2.2;
        for(int i=1;i<5;i++){ vec2 g=-dq*(.35*float(i))-q*0.; float r=length(q-(src*.5-dq*(.6+.45*float(i)))); fl+=vec3(.3,.55,1.)*smoothstep(.05+.02*float(i),.0,abs(r-.04*float(i)))*.12; }
        c=c*(1.-.45*f)+fl*f*1.2+vec3(1.,.86,.7)*f*f*.45;
        c=c/(1.+c*.15);
        o=vec4(toSrgb(c),1.); }`, { tA: null, tB: null, p: 0, uAsp: 1 });
    return {
      render({ A, B, p, out }) {
        if (p <= 0) return gfx.copy(A, out);
        if (p >= 1) return gfx.copy(B, out);
        P.u.tA.value = A.texture; P.u.tB.value = B.texture; P.u.p.value = p; P.u.uAsp.value = gfx.aspect; P.render(out);
      },
    };
  },
};
