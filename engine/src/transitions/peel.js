// peel: the outgoing frame is a sheet of paper that curls off around a moving cylinder, revealing the next scene.
import { COLOR, HASH } from '../engine/glsl.js';

export const peel = {
  dur: 1.9,
  create({ gfx }) {
    const P = gfx.pass(COLOR + HASH + `uniform sampler2D tA,tB; uniform float p,uAsp;
      const float PI=3.14159265;
      vec3 A(vec2 u){ return toLin(clamp(texture(tA,u).rgb,0.,1.)); }
      vec3 B(vec2 u){ return toLin(clamp(texture(tB,u).rgb,0.,1.)); }
      void main(){ vec2 asp=vec2(uAsp,1.); vec2 q=(vUv-.5)*asp; vec2 dir=normalize(vec2(1.,.42));
        float mx=dot(vec2(.5,.5)*asp,dir)+.02, mn=dot(vec2(-.5,-.5)*asp,dir);
        float R=.09; float e=p*p*(3.-2.*p); float L=mix(mx+.02,mn-PI*R-.1,e);
        float x=dot(q,dir); float d=x-L; vec3 c;
        // what the uncovered world looks like, with the curl's shadow on it
        vec3 b=B(vUv); float sh=exp(-max(d-R,0.)*9.)*.55*step(R*.2,d); 
        bool done=false; vec3 col=b*(1.-sh);
        // backside of the page lying over (d<0) or on the top of the cylinder (0<=d<R)
        float sTop=-1., sBot=-1.;
        if(d<0.) sTop=PI*R-d; else if(d<R){ float a=asin(clamp(d/R,-1.,1.)); sTop=PI*R-R*a; sBot=R*a; }
        if(sTop>0.){ float src=L+sTop; if(src<=mx){ vec2 uq=q+dir*(src-x); vec2 u=uq/asp+.5; vec3 a=A(u); float l=luma(a);
            vec3 back=mix(vec3(.80,.79,.76),vec3(l)*.9,.18); float k=d<0.?.62+.38*exp(d*5.):mix(1.,.55,pow(d/R,2.)); col=back*k; done=true; } }
        if(!done&&sBot>=0.){ vec2 uq=q+dir*(L+sBot-x); col=A(uq/asp+.5)*mix(1.,.55,d/R); done=true; }
        if(!done&&d<0.) col=A(vUv)*(1.-.35*exp(d*14.)*step(-.6,d));
        o=vec4(toSrgb(col),1.); }`, { tA: null, tB: null, p: 0, uAsp: 1 });
    return {
      render({ A, B, p, out }) {
        if (p <= 0) return gfx.copy(A, out);
        if (p >= 1) return gfx.copy(B, out);
        P.u.tA.value = A.texture; P.u.tB.value = B.texture; P.u.p.value = p; P.u.uAsp.value = gfx.aspect; P.render(out);
      },
    };
  },
};
