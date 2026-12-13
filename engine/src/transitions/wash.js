// wash: a sheet of water runs across the frame; where it passes, the next scene shows through its moving surface,
// then the water thins and recedes.
import { COLOR, NOISE } from '../engine/glsl.js';

export const wash = {
  dur: 2.2,
  create({ gfx }) {
    const P = gfx.pass(COLOR + NOISE + `uniform sampler2D tA,tB; uniform float p,uAsp,uT;
      void main(){ vec2 asp=vec2(uAsp,1.); vec2 q=vUv*asp;
        float front=mix(-.25,1.25,smoothstep(0.,.75,p))*uAsp + (vnoise(vec2(vUv.y*2.6,uT*.4))-.5)*.3 + sin(vUv.y*7.+uT*2.)*.025;
        float d=front-q.x; float wet=smoothstep(0.,.05,d); float depth=(1.-smoothstep(.55,1.,p))*wet;
        vec2 n=vec2(fbm(q*6.+vec2(uT*.8,0.)),fbm(q*6.+vec2(0.,uT*.7)+7.))-.5;
        vec2 uB=vUv+n*.018*depth; vec3 b=toLin(clamp(texture(tB,uB).rgb,0.,1.)); vec3 a=toLin(clamp(texture(tA,vUv+n*.01*smoothstep(.08,0.,-d)).rgb,0.,1.));
        float caus=smoothstep(.55,.8,fbm(q*9.+n*2.+uT*.5))*.06*depth; b=b*(1.-.12*depth)+vec3(.55,.75,.85)*caus+vec3(.01,.02,.025)*depth; float sheen=pow(max(n.y+.2,0.),3.)*.25*depth; b+=vec3(.6,.7,.8)*sheen;
        vec3 c=mix(a,b,wet);
        float edge=exp(-abs(d)*70.)*(1.-smoothstep(.7,1.,p)); c*=1.-.3*edge; c+=vec3(.5,.6,.65)*exp(-abs(d-.012)*220.)*.18*(1.-smoothstep(.7,1.,p));
        o=vec4(toSrgb(c),1.); }`, { tA: null, tB: null, p: 0, uAsp: 1, uT: 0 });
    return {
      render({ A, B, p, out, time }) {
        if (p <= 0) return gfx.copy(A, out);
        if (p >= 1) return gfx.copy(B, out);
        P.u.tA.value = A.texture; P.u.tB.value = B.texture; P.u.p.value = p; P.u.uAsp.value = gfx.aspect; P.u.uT.value = p * 3.0; P.render(out);
      },
    };
  },
};
