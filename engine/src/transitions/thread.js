// thread: one warm-gold thread of light sweeps diagonally; behind it the outgoing frame burns away along a ragged
// edge with embers and drifting sparks, revealing the incoming frame; a faint afterglow trails it.
import { COLOR, NOISE } from '../engine/glsl.js';
import { lin, sm } from './common.js';

export const thread = {
  dur: 2.2,
  create({ gfx }) {
    const P = gfx.pass(COLOR + NOISE + `uniform sampler2D tA,tB; uniform float p,uAsp,uF;
      vec3 shoulder(vec3 c){ vec3 k=step(vec3(.82),c); return mix(c,.82+.18*(1.-exp(-(c-.82)/.18)),k); }
      void main(){ vec2 q=(vUv-.5)*vec2(uAsp,1.);
        vec2 n=normalize(vec2(1.,.42)), t=vec2(-n.y,n.x); float s=dot(q,n), al=dot(q,t); float F=uF;
        float rag=.05*(fbm(vec2(al*5.,p*1.5+3.))-.5)*2.+.014*(vnoise(vec2(al*38.,p*4.))-.5)+.005*(vnoise(vec2(al*140.,7.))-.5);
        float d=s-(F+rag);                       // >0 : still paper/frame A,  <0 : burnt through
        float px=1.5/uRes.y;
        vec3 a=toLin(clamp(texture(tA,vUv).rgb,0.,1.)), b=toLin(clamp(texture(tB,vUv).rgb,0.,1.));
        float band=.03+.025*vnoise(vec2(al*11.,2.));
        float mA=ss(-px,px,d), mC=ss(-band-px,-band+px,d);
        // heat ahead of the front: browning, then a thin incandescent lip
        float heat=exp(-max(d,0.)/.028); vec3 aw=a*mix(vec3(1.),vec3(1.05,.78,.52),heat*.75)*(1.-.45*heat*ss(.0,.012,.012-d));
        // char band with crawling embers
        float h2=ss(-band,0.,d); float em=pow(vnoise(vec2(al*85.,s*85.+p*6.)),3.)*1.6+pow(vnoise(vec2(al*31.,s*31.-p*3.)),4.)*1.2;
        vec3 ch=vec3(.022,.011,.006)+a*.06+vec3(2.4,.75,.16)*em*h2*h2+vec3(1.,.35,.08)*.25*h2;
        vec3 c=b;
        // afterglow on the revealed frame
        float ag=exp(-max(-d-band,0.)/.16)*(1.-mC); c+=vec3(.55,.30,.10)*ag*.22;
        c=mix(c,ch,mC*(1.-mA)); c=mix(c,aw,mA);
        float lip=exp(-abs(d)/.0045); c+=vec3(2.2,1.,.3)*lip*.8;
        // the thread itself, a breath ahead of the fire
        float st=F+.035+.012*sin(al*6.+p*7.)+.006*sin(al*17.-p*11.); float dt=s-st;
        float core=exp(-dt*dt/(.0024*.0024)), glow=exp(-abs(dt)/.018), wide=exp(-abs(dt)/.09);
        c*=1.-.35*glow; // the thread outshines what is under it
        c+=vec3(3.4,2.3,1.05)*core+vec3(1.9,1.05,.30)*glow*.75+vec3(1.,.55,.15)*wide*.22;
        // sparks lifted off the front
        if(abs(s-F)<.32){ const float CS=.055; vec2 cell0=floor(vec2(al,s)/CS); vec3 sp=vec3(0.);
          for(int j=-4;j<=1;j++)for(int i=-2;i<=2;i++){ vec2 id=cell0+vec2(float(i),float(j)); vec2 h=hash22(id*1.37+11.); vec2 h2b=hash22(id*2.71+3.);
            if(h2b.x<.45) continue; float sc=(id.y+h.y)*CS; float ad=F-sc; if(ad<0.||ad>.3) continue;
            vec2 q0=t*((id.x+h.x)*CS)+n*sc; vec2 pos=q0+n*.12*ad+vec2(0.,.30)*ad+t*(h2b.y-.5)*.10*ad+vec2(.01*sin(ad*40.+h.x*6.),0.);
            float r=length(q-pos); float life=exp(-ad/.09)*(.6+.4*sin(ad*90.+h.y*20.));
            sp+=vec3(2.2,1.1,.35)*life*(exp(-r*r/(.0016*.0016))+.25*exp(-r/.006)); }
          c+=sp; }
        o=vec4(toSrgb(shoulder(c)),1.); }`, { tA: null, tB: null, p: 0, uAsp: 1, uF: 0 });
    return {
      render({ A, B, p, out }) {
        if (p <= 0) return gfx.copy(A, out);
        if (p >= 1) return gfx.copy(B, out);
        const asp = gfx.aspect, nx = 1 / Math.hypot(1, 0.42), ny = 0.42 * nx, smax = 0.5 * asp * nx + 0.5 * ny;
        const e = 0.5 * p + 0.5 * sm(p);
        P.u.uF.value = -smax - 0.42 + (2 * smax + 0.42 + 0.48) * e;
        P.u.tA.value = A.texture; P.u.tB.value = B.texture; P.u.p.value = p; P.u.uAsp.value = asp; P.render(out);
      },
    };
  },
};
