// wipe: a foreground wipe in paper — a torn sheet edge sweeps across the frame (cut.dir 1 = left→right, -1 = right→left),
// like a cut-paper flat sliding past the lens; the new scene is behind it. The edge has a fibrous white tear and a shadow.
import { COLOR, NOISE } from '../engine/glsl.js';
export const wipe = {
  dur: 1.25,
  create({ gfx }) {
    const P = gfx.pass(COLOR + NOISE + `uniform sampler2D tA,tB; uniform float p,uDir,uAsp;
      void main(){ vec2 u=vUv; float x=uDir>0.?u.x:1.-u.x; float e=mix(-.25,1.25,p);
        float tear=(vnoise(vec2(u.y*7.,1.3))-.5)*.08+(vnoise(vec2(u.y*40.,4.1))-.5)*.02+(vnoise(vec2(u.y*160.,9.))-.5)*.006;
        float d=x-(e+tear);                       // <0: already swept (B); >0: still A
        vec2 ua=u+vec2(uDir*p*.05,0.), ub=u-vec2(uDir*(1.-p)*.05,0.);
        vec3 a=toLin(clamp(texture(tA,ua).rgb,0.,1.)), b=toLin(clamp(texture(tB,ub).rgb,0.,1.));
        vec3 col=d>0.?a:b;
        float paper=smoothstep(-.035,-.03,d)*(1.-smoothstep(-.002,0.,d));          // the torn white rim of the flat
        float fib=vnoise(vec2(u.y*300.,d*400.));
        col=mix(col,vec3(.83,.79,.7)*(.85+.25*fib),paper);
        col*=1.-.55*exp(-pow((d+.04)*35.,2.))*step(d,-.03);                       // shadow the flat casts on the new scene
        o=vec4(toSrgb(col),1.); }`, { tA: null, tB: null, p: 0, uDir: 1, uAsp: 1 });
    return {
      render({ A, B, p, out, b }) {
        if (p <= 0) return gfx.copy(A, out); if (p >= 1) return gfx.copy(B, out);
        const cut = (b && b.def && b.def.cut) || {}; P.u.uDir.value = cut.dir || 1;
        P.u.tA.value = A.texture; P.u.tB.value = B.texture; P.u.p.value = p; P.render(out);
      },
    };
  },
};
