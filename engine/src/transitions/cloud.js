// cloud: fly through a pastel cloud bank. Rounded, clay-soft puffs (a height-field union of spheres, lit from the
// upper left, periwinkle in shade) roll in from the edges on three depth layers and fill the frame while the
// outgoing frame pushes forward and defocuses; then they part to reveal the incoming frame settling in.
import { COLOR, NOISE } from '../engine/glsl.js';
import { mipSlot, lin, s5 } from './common.js';

const CLOUD = COLOR + NOISE + `
uniform float p,uAsp;
float cov(float a0,float a1,float b0,float b1){ return ss(a0,a1,p)*(1.-ss(b0,b1,p)); }
// one depth layer of puffs. c: coverage 0..1, cs: cell size, back: amount of solid backdrop at full cover
vec4 layer(vec2 uv,float zoom,vec2 drift,float sd,float c,float cs,vec3 shade,vec3 lit,float haze,float back){
  if(c<=.001) return vec4(0.);
  vec2 q0=(uv-.5)*vec2(uAsp,1.);
  vec2 q=q0/(1.+zoom*p)+drift*p;
  vec2 g=q/cs; vec2 id0=floor(g);
  float best=-1.,cv=0.; vec3 Na=vec3(0.); float wsum=0.;
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ vec2 id=id0+vec2(float(i),float(j)); vec2 h=hash22(id+sd), h2=hash22(id*1.7+sd+19.);
    vec2 ctr=(id+.2+.6*h)*cs; float ec=length((ctr-drift*p)*(1.+zoom*p)*vec2(.72,1.));
    float t0=clamp(.45-.5*ec+.2*h2.x,0.,.72);                           // edges first, centre last
    float grow=ss(t0,t0+.2,c); if(grow<=0.) continue;
    ctr+=normalize(ctr+1e-4)*(1.-grow)*.32;                                  // rolls in from the edge
    float r=cs*(.62+.42*h2.y)*(.6+.4*grow); vec2 d=q-ctr; float dl=length(d);
    float rim=dl*dl/(r*r); float wob=1.+(.08*(vnoise(normalize(d+1e-5)*2.2+id*3.1)-.5)+.04*(vnoise(d/cs*6.+id)-.5))*rim; float R=r*wob;
    if(dl>=R) continue;
    float hgt=sqrt(R*R-dl*dl)/cs+h2.x*.35;                                  // sphere cap height + a little lift
    float a=ss(R,R*.86,dl)*ss(0.,.35,grow);
    vec3 Ni=normalize(vec3(d/R,sqrt(max(1.-dl*dl/(R*R),0.)))); float w=exp(20.*hgt)*a; Na+=Ni*w; wsum+=w; best=max(best,hgt); cv=max(cv,a); }
  vec3 N=wsum>0.?normalize(Na):vec3(0.,0.,1.);
  vec3 L=normalize(vec3(-.52,.62,.58));
  float dif=max(dot(N,L),0.), wrap=max(dot(N,L)*.5+.5,0.);
  vec3 col=mix(shade,lit,ss(.05,.95,wrap*.55+dif*.6));
  col+=vec3(1.,.93,.86)*.38*pow(1.-N.z,2.)*ss(.2,.8,dif);                  // silver lining on lit rims
  col*=mix(.84,1.,ss(.2,1.,best/1.2));                                       // lower puffs sit in shade
  col*=.92+.14*uv.y;
  // solid backdrop that closes the far layer
  float bd=back*ss(.55,1.,c); vec3 bcol=mix(shade,lit,.55+.25*uv.y);
  vec3 outc=mix(bcol,col,cv); float a=max(cv,bd);
  outc=mix(outc,vec3(.66,.70,1.),haze);
  return vec4(outc*a,a); }
void main(){ vec2 uv=vUv;
  vec4 f=layer(uv,.55,vec2(.05,.02),3.7,cov(.03,.40,.60,.94),.115,vec3(.36,.40,.88),vec3(.90,.92,1.),.30,1.);
  vec4 m=layer(uv,1.3,vec2(-.04,.03),17.3,cov(.10,.44,.55,.88),.20,vec3(.26,.31,.84),vec3(1.,.99,1.),.10,0.);
  vec4 n=layer(uv,1.9,vec2(.02,-.04),41.1,cov(.18,.47,.52,.84),.28,vec3(.22,.27,.80),vec3(1.06,1.03,1.),0.,0.);
  vec4 acc=f; acc=m+acc*(1.-m.a); acc=n+acc*(1.-n.a);
  o=acc; }`;

export const cloud = {
  dur: 2.4,
  create({ gfx }) {
    const mA = mipSlot(gfx, 0), mB = mipSlot(gfx, 1);
    const ct = gfx.target({ scale: 0.75 });
    const C = gfx.pass(CLOUD, { p: 0, uAsp: 1 });
    const P = gfx.pass(COLOR + `uniform sampler2D mA,mB,tC; uniform float p,uZa,uZb,uLa,uLb,uSw;
      void main(){ vec2 ua=.5+(vUv-.5)/uZa, ub=.5+(vUv-.5)/uZb;
        vec3 a=textureLod(mA,ua,uLa).rgb, b=textureLod(mB,ub,uLb).rgb; vec3 base=mix(a,b,uSw);
        vec4 cl=texture(tC,vUv); float lift=ss(0.,.5,p)*(1.-ss(.5,1.,p));
        base=mix(base,vec3(.55,.60,.98)*.8+base*.25,lift*.3);
        vec3 c=base*(1.-cl.a)+cl.rgb; o=vec4(toSrgb(c),1.); }`, { mA: null, mB: null, tC: ct.texture, p: 0, uZa: 1, uZb: 1, uLa: 0, uLb: 0, uSw: 0 });
    return {
      render({ A, B, p, out }) {
        if (p <= 0) return gfx.copy(A, out);
        if (p >= 1) return gfx.copy(B, out);
        const U = P.u;
        if (p < 0.6) U.mA.value = mA.update(A);
        if (p > 0.4) U.mB.value = mB.update(B);
        C.u.p.value = p; C.u.uAsp.value = gfx.aspect; C.render(ct);
        U.p.value = p; U.uZa.value = 1 + 0.5 * s5(lin(p, 0, 0.56)); U.uLa.value = 5 * s5(lin(p, 0.04, 0.5));
        U.uZb.value = 1.32 - 0.32 * s5(lin(p, 0.44, 1)); U.uLb.value = 5 * (1 - s5(lin(p, 0.5, 0.96)));
        U.uSw.value = s5(lin(p, 0.47, 0.53)); U.tC.value = ct.texture;
        P.render(out);
      },
    };
  },
};
