// iris: a seven-blade camera diaphragm closes on the outgoing frame, turns, and opens on the next scene.
import { COLOR, HASH } from '../engine/glsl.js';

export const iris = {
  dur: 1.8,
  create({ gfx }) {
    const P = gfx.pass(COLOR + HASH + `uniform sampler2D tA,tB; uniform float p,uAsp;
      const float PI=3.14159265; const float NB=7.;
      float poly(vec2 q,float r,float rot){ float a=atan(q.y,q.x)+rot; float s=2.*PI/NB; float k=mod(a+s*.5,s)-s*.5; return length(q)*cos(k)-r*cos(s*.5); }
      void main(){ vec2 q=(vUv-.5)*vec2(uAsp,1.); float first=step(p,.5); float k=first>.5?p/.5:(1.-p)/.5; k=k*k*(3.-2.*k);
        float R=mix(1.15,0.,k); float rot=p*2.2; float d=poly(q,R,rot);
        vec3 img=first>.5?toLin(clamp(texture(tA,vUv).rgb,0.,1.)):toLin(clamp(texture(tB,vUv).rgb,0.,1.));
        img*=1.-.35*k*smoothstep(-.25,0.,d);
        // blades: dark brushed metal with a thin bright edge and seams between blades
        float a=atan(q.y,q.x)+rot; float seam=abs(fract((a+PI)/(2.*PI)*NB+length(q)*1.6)-.5);
        vec3 metal=vec3(.018,.019,.022)*(1.+.6*smoothstep(.5,.0,seam))+vec3(.03)*hash12(floor(q*800.))*.2;
        metal+=vec3(.9,.85,.75)*.25*smoothstep(.006,.0,abs(d))*step(.001,R);
        float fw=fwidth(d); float m=smoothstep(-fw,fw,d);
        o=vec4(toSrgb(mix(img,metal,m)),1.); }`, { tA: null, tB: null, p: 0, uAsp: 1 });
    return {
      render({ A, B, p, out }) {
        if (p <= 0) return gfx.copy(A, out);
        if (p >= 1) return gfx.copy(B, out);
        P.u.tA.value = A.texture; P.u.tB.value = B.texture; P.u.p.value = p; P.u.uAsp.value = gfx.aspect; P.render(out);
      },
    };
  },
};
