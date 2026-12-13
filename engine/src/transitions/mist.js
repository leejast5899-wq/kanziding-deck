// mist: an invisible cut through cloud — rising paper-white mist thickens over the outgoing shot and thins on the new one.
import { COLOR, NOISE } from '../engine/glsl.js';
export const mist = {
  dur: 2.0,
  create({ gfx }) {
    const P = gfx.pass(COLOR + NOISE + `uniform sampler2D tA,tB; uniform float p;
      float mfbm(vec2 q){ return vnoise(q)*.5+vnoise(q*2.1+3.)*.27+vnoise(q*4.3+7.)*.15+vnoise(q*8.7)*.08; }
      void main(){ vec2 u=vUv; float n=mfbm(u*vec2(3.,2.)+vec2(0.,-p*1.2));
        float dens=sin(3.14159*p); float m=smoothstep(.3,.75,n+dens*.9-.35)*dens;
        float k=smoothstep(.42,.58,p+ (n-.5)*.25);
        vec3 a=toLin(clamp(texture(tA,u+vec2(0.,p*.02)).rgb,0.,1.)), b=toLin(clamp(texture(tB,u-vec2(0.,(1.-p)*.02)).rgb,0.,1.));
        vec3 col=mix(a,b,k); vec3 fogc=mix(vec3(.62,.66,.64),vec3(.8,.82,.78),n);
        col=mix(col,fogc,clamp(m*1.15,0.,1.));
        o=vec4(toSrgb(col),1.); }`, { tA: null, tB: null, p: 0 });
    return { render({ A, B, p, out }) { if (p <= 0) return gfx.copy(A, out); if (p >= 1) return gfx.copy(B, out); P.u.tA.value = A.texture; P.u.tB.value = B.texture; P.u.p.value = p; P.render(out); } };
  },
};
