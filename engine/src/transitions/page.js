// page: the outgoing frame turns like a book page. A cylinder curl peels from the bottom-right corner to the left,
// showing the paper's back (warm off-white with fibre and faint show-through), curl shading, a highlight on the roll,
// and a soft shadow cast onto the incoming frame.
import { COLOR, NOISE } from '../engine/glsl.js';
import { lin, s5, mix } from './common.js';

export const page = {
  dur: 2.2,
  create({ gfx }) {
    const P = gfx.pass(COLOR + NOISE + `uniform sampler2D tA,tB; uniform float p,uAsp,uR,uPos,uSh; uniform vec2 uDir;
      const float PI=3.14159265;
      vec3 Aq(vec2 q){ return toLin(clamp(texture(tA,vec2(q.x/uAsp,q.y)).rgb,0.,1.)); }
      float inPage(vec2 q,float px){ vec2 e=min(q,vec2(uAsp,1.)-q); return ss(-px,px,min(e.x,e.y)); }
      vec3 paper(vec2 q){ float f=fbm(q*vec2(90.,60.)); float g=vnoise(q*520.); vec3 c=vec3(.86,.82,.74)*(1.+(f-.5)*.07+(g-.5)*.04); return c; }
      void main(){ float px=1.2/uRes.y; vec2 q=vec2(vUv.x*uAsp,vUv.y); vec2 n=uDir; float R=uR;
        float d=dot(q,n)-uPos;
        vec3 L=normalize(vec3(-.45,.25,.86)); // in (along n, across, up)
        vec3 c=toLin(clamp(texture(tB,vUv).rgb,0.,1.));
        // shadow of the lifted page on what lies beneath
        float shB=exp(-max(d-R*.55,0.)/(R*1.1+.035))*ss(-.02,R*.4,d)*uSh; c*=1.-.55*shB;
        // flat, unturned part of the page (front)
        if(d<0.){ vec3 a=Aq(q); float ao=exp(d/.035)*.18; a*=1.-ao; c=mix(c,a,inPage(q,px)); }
        // lower part of the roll: the printed front, seen on the inside of the curl
        if(d>=0.&&d<=R){ float th=asin(clamp(d/R,0.,1.)); float s0=R*th; vec2 q0=q+n*(s0-d); float cv=inPage(q0,px);
          if(cv>0.){ vec3 a=Aq(q0); vec3 Ni=vec3(-sin(th),0.,cos(th)); float sh=.42+.5*max(dot(Ni,L),0.); a*=sh*(.75+.25*cos(th)); c=mix(c,a,cv); } }
        // top layer: back of the paper, on the roll (0<=d<=R) or lying flat over the page (d<0)
        if(d<=R){ float s,phi; vec3 N;
          if(d>=0.){ float th=asin(clamp(d/R,0.,1.)); phi=PI-th; s=R*phi; N=vec3(sin(phi),0.,-cos(phi)); }
          else { phi=PI; s=PI*R-d; N=vec3(0.,0.,1.); }
          vec2 q1=q+n*(s-d); float cv=inPage(q1,px);
          if(cv>0.){ vec3 bk=paper(q1); vec3 ink=Aq(vec2(q1.x,q1.y)); bk*=1.-.07*(1.-luma(ink)); // faint show-through
            float dif=max(dot(N,L),0.); float lit=.55+.48*dif; vec3 Hh=normalize(L+vec3(0.,0.,1.)); float sp=pow(max(dot(N,Hh),0.),24.);
            bk=bk*lit+vec3(1.,.98,.94)*sp*.22;
            if(d>=0.) bk*=1.-.25*ss(.6,1.,d/R); // the far side of the roll turns from the light
            // flap edge throws a thin shadow onto the page below
            c=mix(c,bk,cv); }
          else if(d<0.){ // just outside the flap: contact shadow
            float s2=PI*R-(d+.018); vec2 q2=q+n*(s2-d); float near=inPage(q2,.012); c*=1.-.28*near; }
        }
        o=vec4(toSrgb(c),1.); }`, { tA: null, tB: null, p: 0, uAsp: 1, uR: 0.1, uPos: 0, uSh: 1, uDir: [0, 0] });
    P.u.uDir.value = new gfx.THREE.Vector2();
    return {
      render({ A, B, p, out }) {
        if (p <= 0) return gfx.copy(A, out);
        if (p >= 1) return gfx.copy(B, out);
        const asp = gfx.aspect, nx = 1 / Math.hypot(1, 0.26), ny = -0.26 * nx;
        const pr = [0, asp * nx, ny, asp * nx + ny], mx = Math.max(...pr), mn = Math.min(...pr);
        const R = 0.085 + 0.075 * Math.sin(Math.PI * Math.min(1, p * 1.1));
        const e = s5(lin(p, 0, 1)) * 0.75 + p * 0.25;
        const U = P.u;
        U.uR.value = R; U.uPos.value = mix(mx + 0.004, mn - R - 0.06, e); U.uDir.value.set(nx, ny); U.uSh.value = 1 - s5(lin(p, 0.82, 1));
        U.tA.value = A.texture; U.tB.value = B.texture; U.p.value = p; U.uAsp.value = asp; P.render(out);
      },
    };
  },
};
