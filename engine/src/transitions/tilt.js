// tilt: the camera keeps moving — a vertical tilt carries us out of one shot and into the next as if they were one tall
// painted scroll (cut.dir -1 = tilt down, content rises; +1 = tilt up). Motion-blurred, joined by a soft seam of haze.
import { COLOR } from '../engine/glsl.js';
export const tilt = {
  dur: 1.5,
  create({ gfx }) {
    const P = gfx.pass(COLOR + `uniform sampler2D tA,tB; uniform float p,uDir;
      vec3 at(vec2 u,float o){ float y=u.y+(uDir<0.?-o:o); float inA=uDir<0.?step(0.,y):step(y,1.);
        vec2 ua=vec2(u.x,clamp(y,0.,1.)), ub=vec2(u.x,clamp(uDir<0.?y+1.:y-1.,0.,1.));
        vec3 a=toLin(clamp(texture(tA,ua).rgb,0.,1.)), b=toLin(clamp(texture(tB,ub).rgb,0.,1.));
        return mix(b,a,inA); }
      void main(){ float k=p*p*p*(p*(p*6.-15.)+10.); float v=sin(3.14159*p)*.06; vec3 c=vec3(0.); float w=0.;
        for(int i=0;i<9;i++){ float t=float(i)/8.-.5; float ww=1.-abs(t); c+=at(vUv,k+t*v)*ww; w+=ww; } c/=w;
        float seam=uDir<0.?abs(vUv.y-(1.-k)):abs(vUv.y-k); c=mix(c,vec3(.55,.58,.6),exp(-seam*seam*900.)*.35);
        o=vec4(toSrgb(c),1.); }`, { tA: null, tB: null, p: 0, uDir: -1 });
    return {
      render({ A, B, p, out, b }) {
        if (p <= 0) return gfx.copy(A, out); if (p >= 1) return gfx.copy(B, out);
        const cut = (b && b.def && b.def.cut) || {}; P.u.uDir.value = cut.dir || -1;
        P.u.tA.value = A.texture; P.u.tB.value = B.texture; P.u.p.value = p; P.render(out);
      },
    };
  },
};
