// portal: the outgoing frame becomes a screen/card inside the incoming world.
// With a hook (b.inst.portal.in(sb) -> { c:[TL,TR,BR,BL] clip corners, a, shade }) A is mapped onto that quad.
// Without one, A shrinks into a floating card that tilts away and recedes into B, casting a soft shadow.
import * as THREE from 'three';
import { COLOR, SDF } from '../engine/glsl.js';
import { mipSlot, quadToUv, lin, sm, s5, mix } from './common.js';

const FULL = [[-1, 1], [1, 1], [1, -1], [-1, -1]];

export const portal = {
  dur: 2.6,
  create({ gfx }) {
    const mA = mipSlot(gfx, 0), mB = mipSlot(gfx, 1);
    const H = new THREE.Matrix3(), Hs = new THREE.Matrix3();
    const P = gfx.pass(COLOR + SDF + `uniform sampler2D tA,tB,mA,mB; uniform mat3 uH,uHs; uniform float uAlpha,uShade,uShadow,uAsp,uRound,uRim,uBz,uBlod,uHook;
      void main(){ vec2 cl=vUv*2.-1.;
        vec3 b;
        if(uHook>.5) b=toLin(clamp(texture(tB,vUv).rgb,0.,1.));
        else { vec2 ub=.5+(vUv-.5)/uBz; b=uBlod>.02?textureLod(mB,ub,uBlod).rgb:toLin(clamp(texture(tB,ub).rgb,0.,1.)); }
        // soft shadow of the card on the world behind it
        if(uShadow>0.){ vec3 s=uHs*vec3(cl,1.); if(s.z>1e-6){ vec2 su=s.xy/s.z; float dd=sdBox2((su-.5)*vec2(uAsp,1.),vec2(uAsp*.5,.5)); b*=1.-uShadow*(1.-ss(-.03,.12,dd)); } }
        vec3 q=uH*vec3(cl,1.); vec3 c=b;
        if(q.z>1e-7&&uAlpha>0.){ vec2 uv=q.xy/q.z; vec2 gx=dFdx(uv),gy=dFdy(uv);
          vec2 cp=(uv-.5)*vec2(uAsp,1.); float sd=sdRound2(cp,vec2(uAsp*.5,.5),uRound); float fw=max(fwidth(sd),1e-5); float cov=1.-ss(-fw,fw,sd);
          if(cov>0.){ vec2 rs=vec2(textureSize(tA,0)); float m=max(length(gx*rs),length(gy*rs)); vec2 cu=clamp(uv,0.,1.);
            vec3 sharp=toLin(clamp(texture(tA,cu).rgb,0.,1.)); float f=ss(1.02,1.5,m); vec3 a=f>0.?mix(sharp,textureGrad(mA,cu,gx*.85,gy*.85).rgb,f):sharp;
            a*=uShade; float rim=exp(-max(-sd,0.)/(fw*1.6)); a+=vec3(.9,.95,1.)*rim*uRim;
            c=mix(b,a,cov*uAlpha); } }
        o=vec4(toSrgb(c),1.); }`,
    { tA: null, tB: null, mA: null, mB: null, uH: H, uHs: Hs, uAlpha: 1, uShade: 1, uShadow: 0, uAsp: 1, uRound: 0, uRim: 0, uBz: 1, uBlod: 0, uHook: 0 });
    const card = [[0, 0], [0, 0], [0, 0], [0, 0]], shc = [[0, 0], [0, 0], [0, 0], [0, 0]], blend = [[0, 0], [0, 0], [0, 0], [0, 0]];
    const v = new THREE.Vector3(), e = new THREE.Euler(), m4 = new THREE.Matrix4();
    // a 16:9 card in a tiny perspective world; returns clip corners
    function cardCorners(k, outC, sx = 0, sy = 0) {
      const asp = gfx.aspect, D = 2.7;
      const S = mix(1, 0.34, k), z = -1.9 * k, tx = 0.42 * k * asp * 0.55, ty = 0.13 * k;
      e.set(0.2 * Math.sin(k * Math.PI * 0.9), -0.46 * k, -0.035 * k); m4.makeRotationFromEuler(e);
      FULL.forEach(([x, y], i) => {
        v.set(x * asp * S, y * S, 0).applyMatrix4(m4); v.x += tx * asp; v.y += ty; v.z += z;
        const w = D / (D - v.z);
        outC[i][0] = (v.x * w) / asp + sx; outC[i][1] = v.y * w + sy;
      });
      return outC;
    }
    return {
      render({ A, B, p, out, b, sb }) {
        if (p <= 0) return gfx.copy(A, out);
        if (p >= 1) return gfx.copy(B, out);
        const U = P.u;
        let hook = null;
        const fn = b && b.inst && b.inst.portal && b.inst.portal.in;
        if (fn) { try { hook = fn.call(b.inst.portal, sb); } catch (err) { if (!this._warned) { this._warned = 1; console.error('portal.in', err); } } }
        U.tA.value = A.texture; U.tB.value = B.texture; U.uAsp.value = gfx.aspect;
        if (hook && hook.c) {
          const g = sm(lin(p, 0, 0.1));
          for (let i = 0; i < 4; i++) { blend[i][0] = mix(FULL[i][0], hook.c[i][0], g); blend[i][1] = mix(FULL[i][1], hook.c[i][1], g); }
          if (!quadToUv(blend, H)) return gfx.copy(B, out);
          U.uHook.value = 1; U.uAlpha.value = Math.min(1, hook.a ?? 1) * (1 - sm(lin(p, 0.9, 1)));
          U.uShade.value = hook.shade ?? 1; U.uShadow.value = 0; U.uRound.value = 0; U.uRim.value = 0;
          U.mA.value = mA.update(A); U.uBz.value = 1; U.uBlod.value = 0;
        } else {
          const k = s5(lin(p, 0, 0.92));
          quadToUv(cardCorners(k, card), H);
          quadToUv(cardCorners(k, shc, 0.018 * k, -0.045 * k), Hs);
          U.uHook.value = 0; U.uAlpha.value = 1 - sm(lin(p, 0.6, 0.97));
          U.uShade.value = 1 - 0.1 * k; U.uShadow.value = 0.42 * sm(lin(p, 0.04, 0.3)) * (1 - sm(lin(p, 0.62, 0.95)));
          U.uRound.value = 0.035 * sm(lin(p, 0.02, 0.4)); U.uRim.value = 0.22 * sm(lin(p, 0.05, 0.35)) * (1 - sm(lin(p, 0.7, 0.95)));
          U.mA.value = mA.update(A); U.mB.value = mB.update(B);
          U.uBz.value = mix(1.09, 1, s5(lin(p, 0, 0.95))); U.uBlod.value = 2.6 * (1 - s5(lin(p, 0.1, 0.92)));
        }
        P.render(out);
      },
    };
  },
};
