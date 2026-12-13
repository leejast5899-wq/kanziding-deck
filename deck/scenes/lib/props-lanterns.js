// Props for S-lanterns (平溪 / 十分老街 → 竹山 dawn) and S-ridge, built for the craft-detail pass.
//   builder()                      — merge many boxes / geometries into ONE static mesh with per-vertex colour, pattern id and
//                                    emission (one draw call for a whole street)
//   kitMat(W, {...})               — the paper shader for builder meshes: printed-paper patterns (brick, tile ribs, planks,
//                                    ballast, plaster, lit tissue, awning stripes, hazard sleeve, paving, lantern ribs, thatch,
//                                    bamboo, shoji)
//   SKY / skyLanternGeo / lanternMat — 平溪天燈: tapered square tissue body with a domed top, glued corner + shoulder seams,
//                                    crinkled tissue, brush-calligraphy wishes, bamboo hoop + cross wires, burning joss-paper pad
//   flameCard()                    — a small flickering flame (additive)
//   redLanternGeo()                — 燈籠: ribbed red paper lantern with gold caps and a tassel (builder geometry)
//   shophouseStreet(W, ctx, {...}) — seeded 十分老街: 2–3 storey brick / plaster shophouses with arcades, tile roofs, fire
//                                    gables, windows with mullions, shutters, balconies with laundry, signs, awnings, poles,
//                                    wires, red lanterns, and the 平溪線 track (ballast, sleepers, tie plates, rails)
//   workshopKit(W, {...})          — the S1 bamboo workshop rebuilt: bamboo posts with nodes + rope lashings, stone footings,
//                                    plank floor on joists, thatch roof over bamboo rafters, shoji, desk, stool, 燈籠
// Everything is a pure function of its params + seed (rng); no runtime randomness.
import * as THREE from 'three';
import { rng } from '@engine/engine/util.js';
import { NOISE } from '@engine/engine/glsl.js';
import { P3 } from './kit.js';
import { PAPER_GLSL, V3 } from './paper.js';

const TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;
const pick = (R, a) => a[Math.floor(R() * a.length) % a.length];

// ---------------------------------------------------------------- builder: many parts → one geometry
// pattern ids (kitMat): 0 paper · 1 brick · 2 tile ribs · 3 planks · 4 ballast · 5 plaster · 7 lit tissue pane · 8 awning
// stripes · 9 hazard sleeve · 10 paving · 11 lantern ribs · 12 thatch · 13 bamboo · 15 shoji paper · 16 steel
const _unitBox = new THREE.BoxGeometry(1, 1, 1).toNonIndexed();
const _cyl = {};
export function builder() {
  const P = [], N = [], U = [], C = [], T = [], E = [];
  const m3 = new THREE.Matrix3(), v = new THREE.Vector3(), M = new THREE.Matrix4(), q = new THREE.Quaternion(), eu = new THREE.Euler(), sc = new THREE.Vector3(), ps = new THREE.Vector3();
  const api = {
    // add any geometry with a world matrix. o: { c colour, p pattern, e emission colour, ek emission k }
    add(geo, mtx, { c = '#ffffff', p = 0, e = null, ek = 1 } = {}) {
      const g = geo.index ? geo.toNonIndexed() : geo; const pos = g.getAttribute('position'), nor = g.getAttribute('normal'), uv = g.getAttribute('uv');
      m3.getNormalMatrix(mtx); const col = V3(c), em = e ? V3(e, ek) : null;
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i).applyMatrix4(mtx); P.push(v.x, v.y, v.z);
        v.fromBufferAttribute(nor, i).applyMatrix3(m3).normalize(); N.push(v.x, v.y, v.z);
        U.push(uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0); C.push(col.r, col.g, col.b); T.push(p); E.push(em ? em.r : 0, em ? em.g : 0, em ? em.b : 0);
      }
      return api;
    },
    mtx(x, y, z, rot = null, s = null) { ps.set(x, y, z); q.setFromEuler(eu.set(...(rot || [0, 0, 0]))); if (s) sc.set(...s); else sc.set(1, 1, 1); return M.compose(ps, q, sc); },
    // an axis-aligned (optionally rotated) box of size w×h×d centred at x,y,z
    box(w, h, d, x, y, z, o, rot = null) { return api.add(_unitBox, api.mtx(x, y, z, rot, [w, h, d]), o); },
    // a cylinder (radius r, length L) centred at x,y,z; axis 'y' | 'x' | 'z'
    cyl(r, L, x, y, z, o, axis = 'y', seg = 7, r2 = null) {
      const key = seg; if (!_cyl[key]) _cyl[key] = new THREE.CylinderGeometry(1, 1, 1, seg).toNonIndexed();
      const rot = axis === 'x' ? [0, 0, Math.PI / 2] : axis === 'z' ? [Math.PI / 2, 0, 0] : [0, 0, 0];
      if (r2 != null) { const g = new THREE.CylinderGeometry(r, r2, L, seg).toNonIndexed(); return api.add(g, api.mtx(x, y, z, rot), o); }
      return api.add(_cyl[key], api.mtx(x, y, z, rot, [r, L, r]), o);
    },
    // a thin cylinder between two points
    rod(a, b, r, o, seg = 5) { const d = new THREE.Vector3().subVectors(b, a), L = d.length(); const g = new THREE.CylinderGeometry(r, r, L, seg).toNonIndexed();
      const Q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); const m = new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), Q, new THREE.Vector3(1, 1, 1)); return api.add(g, m, o); },
    // a sagging wire (catenary-ish) between two points
    wire(a, b, sag, r, o, n = 10) { const pts = []; for (let i = 0; i <= n; i++) { const t = i / n; pts.push(new THREE.Vector3().lerpVectors(a, b, t).add(new THREE.Vector3(0, -sag * 4 * t * (1 - t), 0))); }
      for (let i = 0; i < n; i++) api.rod(pts[i], pts[i + 1], r, o, 4); return pts; },
    count: () => P.length / 3,
    build() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
      g.setAttribute('col', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('pat', new THREE.Float32BufferAttribute(T, 1)); g.setAttribute('em', new THREE.Float32BufferAttribute(E, 3));
      g.computeBoundingSphere(); return g;
    },
  };
  return api;
}

// ---------------------------------------------------------------- the kit shader (printed paper over card stock)
const KIT_VERT = (inst) => `${P3}
in vec3 position,normal,col,em; in vec2 uv; in float pat; ${inst ? 'in mat4 instanceMatrix;' : ''}
uniform mat4 modelMatrix,viewMatrix,projectionMatrix; uniform float uT,uSway;
out vec3 vW,vN,vNL,vL,vC,vE; out vec2 vUv; out float vP;
void main(){ mat4 M=modelMatrix${inst ? '*instanceMatrix' : ''}; vec4 w=M*vec4(position,1.);
  vW=w.xyz; vN=normalize(mat3(M)*normal); vNL=normal; vL=position; vUv=uv; vC=col; vE=em; vP=pat;
  gl_Position=projectionMatrix*viewMatrix*w; }`;
export function kitMat(W, { inst = false, trans = 0.08, emK = 1, side = THREE.DoubleSide, fogEscape = 0.55, lampK = 1 } = {}) {
  const u = { ...W.U, uTrans: { value: trans }, uEmK: { value: emK }, uFE: { value: fogEscape }, uSway: { value: 0 } };
  return new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: u, side, vertexShader: KIT_VERT(inst),
    fragmentShader: `${P3} in vec3 vW,vN,vNL,vL,vC,vE; in vec2 vUv; in float vP; out vec4 o; ${NOISE} ${PAPER_GLSL}
      uniform float uTrans,uEmK,uFE;
      vec2 plane(vec3 p,vec3 n){ vec3 a=abs(n); return a.y>max(a.x,a.z)?p.xz:(a.x>a.z?p.zy:p.xy); }
      void main(){
        vec3 nl=normalize(vNL); vec2 q=plane(vL,nl); int P=int(vP+.5);
        float mo=vnoise(q*1.3)*.6+vnoise(q*4.1+3.)*.4; vec3 alb=vC*(.9+.2*mo); vec3 em=vE; float tr=uTrans;
        if(P==1){ vec2 b=vec2(q.x/.25,q.y/.105); b.x+=.5*mod(floor(b.y),2.); vec2 f=fract(b); float id=hash12(floor(b));
          float mt=max(1.-smoothstep(.06,.14,min(f.y,1.-f.y)),1.-smoothstep(.025,.06,min(f.x,1.-f.x)));
          alb=mix(alb*(.78+.36*id)*(.92+.16*vnoise(q*30.)),vec3(.36,.33,.29)*(.8+.4*mo),mt*.85); }
        else if(P==2){ float r=sin(vL.z*TAU_/.16); alb*=.72+.34*smoothstep(-.9,.9,r); alb*=.9+.2*vnoise(vL.xz*7.); }
        else if(P==3){ float f=fract(q.x/.14); float id=hash12(vec2(floor(q.x/.14),3.)); alb*=.82+.26*id; alb*=mix(.55,1.,smoothstep(0.,.07,min(f,1.-f)));
          alb*=.9+.12*vnoise(vec2(q.x*55.,q.y*2.5)); }
        else if(P==4){ vec2 w=worley(q*11.); float st=smoothstep(.0,.22,w.y-w.x); float id=hash12(floor(q*11.+.5)); alb*=mix(.25,.75+.5*id,st); }
        else if(P==5){ alb*=.84+.2*fbm(q*.9); alb*=mix(.72,1.,smoothstep(0.,.9,vL.y)); float cr=1.-smoothstep(0.,.012,abs(fbm(q*2.3)-.5)); alb*=1.-cr*.25; }
        else if(P==7){ tr=1.; float fb=fiber(q*.6); em*=(.78+.3*fb)*mix(1.18,.82,vUv.y); alb=mix(alb,vec3(.9,.8,.6),.5); }
        else if(P==8){ float s=step(.5,fract(q.y/.2)); alb=mix(alb,vec3(.78,.72,.6),s*.8); tr=.5; }
        else if(P==9){ float s=step(.5,fract((vL.y+vL.x*.3+vL.z*.3)/.22)); alb=mix(vec3(.02),vec3(.75,.55,.02),s); }
        else if(P==10){ vec2 f=fract(q/vec2(.45,.3)); float l=min(min(f.x,1.-f.x)*1.5,min(f.y,1.-f.y)); alb*=mix(.6,1.,smoothstep(0.,.05,l))*(.85+.3*hash12(floor(q/vec2(.45,.3)))); }
        else if(P==11){ float r=fract(vUv.x*18.); float rib=smoothstep(0.,.18,min(r,1.-r)); alb*=mix(.45,1.,rib); em*=mix(.35,1.,rib)*(.6+.4*sin(vUv.y*3.1416)); tr=1.; }
        else if(P==12){ alb*=.62+.5*vnoise(vec2(vL.x*38.+vL.y*5.,vL.z*2.5)); alb*=.85+.2*vnoise(q*3.); }
        else if(P==13){ alb*=.82+.25*vnoise(vec2((vL.x+vL.z)*70.,vL.y*1.5)); }
        else if(P==15){ tr=.85; alb*=.95+.1*fiber(q*.5); }
        else if(P==16){ vec3 V=normalize(uCam-vW); vec3 H=normalize(uKeyDir+V); alb+=pow(max(dot(normalize(vN),H),0.),30.)*.4; }
        alb*=1.+(fiber(q+vL.zx*.3)-.5)*.14;
        vec3 c=paperShade(alb,normalize(vN),vW,tr);
        float z=length(vW-uCam); float fg=clamp(1.-exp(-uFogD*uFogD*z*z),0.,1.);
        c=mix(c,uFogC,fg)+em*uEmK*(1.-uFE*fg);
        o=vec4(c,1.); }`.replace(/TAU_/g, '6.2831853') });
}

// ---------------------------------------------------------------- 平溪天燈
// Body: four tissue panels, slightly convex, widening from the bamboo hoop (w0) to the shoulder (w1 at sh of the height),
// then folding over into a low dome with a small flat top. uv.x = face index + across (0..4; 4.5 = top), uv.y = up.
export const SKY = { h: 1, w0: 0.46, w1: 0.62, shY: 0.84, top: 0.22, bulge: 0.035, cols: 4, rows: 8, hoopSeg: 20, lash: 0, wire: 0.004, pad: 0.11, hoop: 1.03 };
export function skyLanternGeo(over = {}) {
  const P = { ...SKY, ...over }, B = builder(), sh = 0.8;
  const prof = (v) => { if (v <= sh) { const k = v / sh, e = 1 - Math.pow(1 - k, 1.5); return { y: k * P.h * P.shY, hw: lerp(P.w0, P.w1, e) / 2, b: Math.sin(Math.PI * k) }; }
    const k = (v - sh) / (1 - sh); return { y: P.h * P.shY + P.h * (1 - P.shY) * Math.sin(k * Math.PI / 2), hw: (P.w1 / 2) * (P.top + (1 - P.top) * Math.cos(k * Math.PI / 2)), b: 0 }; };
  for (let f = 0; f < 4; f++) {
    const pos = [], uv = [], idx = [], a = f * Math.PI / 2, ca = Math.cos(a), sa = Math.sin(a);
    for (let j = 0; j <= P.rows; j++) { const v = j / P.rows, pr = prof(v);
      for (let i = 0; i <= P.cols; i++) { const s = -1 + 2 * i / P.cols; const x = s * pr.hw, z = pr.hw + P.bulge * (1 - s * s) * pr.b;
        pos.push(x * ca + z * sa, pr.y, -x * sa + z * ca); uv.push(f + (s + 1) / 2, v); } }
    for (let j = 0; j < P.rows; j++) for (let i = 0; i < P.cols; i++) { const k = j * (P.cols + 1) + i; idx.push(k, k + 1, k + P.cols + 2, k, k + P.cols + 2, k + P.cols + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    B.add(g, new THREE.Matrix4(), { p: 0 });
  }
  { const t = P.w1 / 2 * P.top, g = new THREE.PlaneGeometry(t * 2, t * 2); g.rotateX(-Math.PI / 2); const uv = g.getAttribute('uv'); for (let i = 0; i < uv.count; i++) uv.setXY(i, 4.5, 1); B.add(g, B.mtx(0, P.h, 0), { p: 0 }); }
  // bamboo hoop: a rounded square just outside the mouth, with rattan lashings
  const hw = P.w0 / 2 * P.hoop, rc = hw * 0.28, pts = [];
  for (let c = 0; c < 4; c++) { const cx = (c === 0 || c === 3 ? 1 : -1) * (hw - rc), cz = (c < 2 ? 1 : -1) * (hw - rc), a0 = [0, Math.PI / 2, Math.PI, Math.PI * 1.5][c];
    for (let k = 0; k <= 3; k++) { const a = a0 + (k / 3) * Math.PI / 2; pts.push(new THREE.Vector3(cx + Math.cos(a) * rc, 0.012, cz + Math.sin(a) * rc)); } }
  const curve = new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.2);
  B.add(new THREE.TubeGeometry(curve, P.hoopSeg, P.h * 0.011, 4, true), new THREE.Matrix4(), { p: 1 });
  for (let k = 0; k < P.lash; k++) { const t = (k + 0.5) / P.lash, p = curve.getPointAt(t), tg = curve.getTangentAt(t);
    const g = new THREE.TorusGeometry(P.h * 0.014, P.h * 0.004, 3, 8); const Q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), tg);
    for (const d of [-0.012, 0, 0.012]) B.add(g, new THREE.Matrix4().compose(p.clone().addScaledVector(tg, d * P.h), Q, new THREE.Vector3(1, 1, 1)), { p: 1 }); }
  // two cross wires from the corners to the fuel pad (which hangs a little below the hoop)
  const padY = -P.h * 0.005, cr = (hw - rc) + rc * Math.SQRT1_2;
  for (const [x, z] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) B.rod(new THREE.Vector3(x * cr, 0.012, z * cr), new THREE.Vector3(x * P.pad * 0.4, padY + P.pad * 0.2, z * P.pad * 0.4), P.h * P.wire, { p: 2 }, 3);
  // the fuel pad: a folded stack of gold joss paper
  B.box(P.pad, P.pad * 0.4, P.pad, 0, padY, 0, { p: 3 }, [0, 0.35, 0]);
  B.box(P.pad * 0.8, P.pad * 0.3, P.pad * 0.8, 0, padY + P.pad * 0.25, 0, { p: 3 }, [0.12, 0.9, -0.1]);
  const geo = B.build();
  // the front face (+z) at height y: distance from the axis and its lean (for placing writing on it)
  const vOf = (y) => (y <= P.h * P.shY ? (y / (P.h * P.shY)) * sh : sh);
  const faceZ = (y) => { const pr = prof(vOf(y)); return pr.hw + P.bulge * pr.b; };
  const faceLean = (y) => Math.atan2(faceZ(y + 0.01) - faceZ(y - 0.01), 0.02);
  return { geo, P, faceZ, faceLean, faceHalfW: (y) => prof(vOf(y)).hw };
}
// Lantern paper shader (also bamboo / wire / pad by the `pat` part id). Per-instance seed from gl_InstanceID (or uSeed).
// uInk: which faces carry brush wishes (x..w = faces 0..3). uMulti: share of lanterns sewn from 4 colours (one per face).
export function lanternMat(W, { inst = false, ic = false, seed = 1, ink = [1, 1, 1, 1], multi = 0, glow = '#ff9a40', glowK = 1.6, lit = 1, flick = 1, inkK = 1, color = '#f2b878' } = {}) {
  const u = { ...W.U, uSeed: { value: seed }, uColor: { value: V3(color) }, uInk: { value: new THREE.Vector4(...ink) }, uMulti: { value: multi }, uGlow: { value: V3(glow, glowK) }, uLit: { value: lit }, uFl: { value: flick }, uInkK: { value: inkK } };
  return new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: u, side: THREE.DoubleSide,
    vertexShader: `${P3} in vec3 position,normal,col; in vec2 uv; in float pat; ${inst ? 'in mat4 instanceMatrix;' : ''} ${ic ? 'in vec3 instanceColor;' : ''}
      uniform mat4 modelMatrix,viewMatrix,projectionMatrix; uniform float uSeed; uniform vec3 uColor;
      out vec3 vW,vN,vL,vIC; out vec2 vUv; out float vP,vS;
      void main(){ mat4 M=modelMatrix${inst ? '*instanceMatrix' : ''}; vec4 w=M*vec4(position,1.); vW=w.xyz; vN=normalize(mat3(M)*normal); vL=position; vUv=uv; vP=pat;
        vIC=${ic ? 'instanceColor' : 'uColor'}; vS=${inst ? 'float(gl_InstanceID)*1.618+uSeed' : 'uSeed'}; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `${P3} in vec3 vW,vN,vL,vIC; in vec2 vUv; in float vP,vS; out vec4 o; ${NOISE} ${PAPER_GLSL}
      uniform vec4 uInk; uniform float uMulti,uLit,uFl,uInkK; uniform vec3 uGlow;
      float seg(vec2 p,vec2 a,vec2 b,float w0,float w1){ vec2 pa=p-a,ba=b-a; float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.); float w=mix(w0,w1,h*h); return 1.-smoothstep(w*.6,w,length(pa-ba*h)); }
      // a column of brush-written characters: each a few tapered strokes (heavy entry, flicked exit), dry-brush broken
      float brush(vec2 p,float sd){ float ink=0.; float nc=2.+floor(hash11(sd*3.7)*1.99);
        for(int c=0;c<3;c++){ if(float(c)>=nc) break; vec2 o=vec2(.5+(hash11(sd+float(c))-.5)*.08,.62-float(c)*(.44/(nc-.6)));
          for(int i=0;i<6;i++){ float fi=float(c*7+i); vec2 h=hash21(sd*13.1+fi*3.7); float h3=hash11(sd*5.3+fi*1.9);
            if(h3<.22&&i>1) continue;
            vec2 a,b; float w0=.05,w1=.012;
            if(i==0){ a=o+vec2(-.2,.05+h.y*.04); b=a+vec2(.36+h.x*.08,.035); w0=.04; }                       // 橫
            else if(i==1){ a=o+vec2((h.x-.5)*.2,.1); b=a+vec2(.01,-.2-h.y*.05); w0=.052; }                     // 豎
            else if(i==2){ a=o+vec2(-.02,.0); b=a+vec2(-.2,-.11); w0=.045; w1=.004; }                          // 撇
            else if(i==3){ a=o+vec2(.0,-.01); b=a+vec2(.22,-.1); w0=.02; w1=.05; }                             // 捺
            else if(i==4){ a=o+vec2(.1+(h.x-.5)*.1,.1); b=a+vec2(.04,-.04); w0=.045; w1=.02; }               // 點
            else { a=o+vec2(-.14,-.12+h.y*.04); b=a+vec2(.26,.02); w0=.03; }
            vec2 sdir=normalize(b-a); float dry=.6+.4*smoothstep(.3,.65,vnoise(vec2(dot(p-a,sdir)*5.,dot(p-a,vec2(-sdir.y,sdir.x))*45.)+sd))*smoothstep(.0,.5,dot(p-a,sdir)/length(b-a)+.3);
            ink=max(ink,seg(p,a,b,w0,w1)*dry); } }
        return ink*uInkK; }
      void main(){ int part=int(vP+.5); float sd=vS;
        float fl=1.+uFl*(.10*sin(uT*13.+sd*7.)+.07*sin(uT*29.3+sd*3.)+.05*sin(uT*47.+sd*1.7));
        vec3 V=normalize(uCam-vW); vec3 N=normalize(vN); bool inside=!gl_FrontFacing;
        vec3 c; vec3 em=vec3(0.);
        if(part==0){
          float u=vUv.x,v=vUv.y; float face=min(floor(u),4.); float fu=fract(u); bool top=u>4.2;
          vec3 tint=vIC;
          if(hash11(sd*3.1+.7)<uMulti){ float k=floor(hash11(sd*1.7+face*5.31)*6.);
            tint=k<1.?vec3(.85,.16,.10):k<2.?vec3(.95,.62,.10):k<3.?vec3(.95,.42,.5):k<4.?vec3(.97,.42,.12):k<5.?vec3(.95,.88,.7):vec3(.5,.72,.35); }
          // crinkled tissue: facets + crease lines
          vec2 w=worley(vec2(fu*3.2,v*5.5)+sd*1.3+face*4.); float cr=w.y-w.x; float facet=w.x;
          float crease=(1.-smoothstep(0.,.025,cr))*.6;
          // seams: glued overlaps down each corner, across the shoulder, a hem at the mouth
          float e=min(fu,1.-fu); float seamV=1.-smoothstep(.045,.055,e); float seamH=(1.-smoothstep(.008,.016,abs(v-.8)))+(1.-smoothstep(.022,.03,v));
          float seam=top?0.:clamp(seamV+seamH,0.,1.);
          float glue=top?0.:(1.-smoothstep(.0,.005,abs(e-.055)))*.9+(1.-smoothstep(0.,.003,abs(abs(v-.8)-.016)))*.6;
          float inkF=face<.5?uInk.x:face<1.5?uInk.y:face<2.5?uInk.z:uInk.w; float ink=(top||inside)?0.:brush(vec2(fu,v),sd*7.7+face*11.3)*inkF;
          vec3 alb=tint*mix(.95,1.07,facet)*(1.-crease*.12); alb=mix(alb,tint*1.12+.04,seam*.6); alb*=1.-glue*.25; alb=mix(alb,vec3(.03,.025,.02),ink);
          c=paperShade(alb,N,vW,.7);
          // light from the burning pad: strongest just above the mouth, falling off up the body; seams/ink block it
          float g=.2+.8*exp(-v*2.6)+.6*exp(-v*v*30.); if(top) g=.16;
          if(inside) g*=1.6;
          vec3 tr=pow(tint,vec3(.75));
          vec3 hot=mix(vec3(1.),vec3(1.15,1.05,.8),exp(-v*4.)); em=uGlow*tr*hot*g*(1.-seam*.55)*(1.-glue*.6)*(1.-ink*.95)*(.72+.56*facet-crease*.25)*fl*uLit;
        } else if(part==1){ vec3 alb=vec3(.42,.28,.14)*(.8+.3*vnoise(vL.xz*60.)); c=paperShade(alb,N,vW,.1); em=uGlow*vec3(.9,.6,.35)*.22*fl*uLit; }
        else if(part==2){ c=paperShade(vec3(.08,.08,.09),N,vW,0.); em=uGlow*.05*uLit; }
        else { vec3 alb=vec3(.95,.66,.18)*(.8+.3*vnoise(vL.xz*90.)); c=paperShade(alb,N,vW,.3); em=vec3(1.,.62,.22)*3.2*fl*uLit*(.6+.6*vnoise(vL.xz*40.+uT*3.)); }
        float z=length(vW-uCam); float fg=clamp(1.-exp(-uFogD*uFogD*z*z),0.,1.);
        o=vec4(mix(c,uFogC,fg)+em*(1.-.55*fg),1.); }` });
}
// a flickering flame (two crossed additive cards), base at y=0, height h
export function flameCard(h = 0.16) {
  const U = { uT: { value: 0 }, uK: { value: 1 }, uS: { value: 1 } };
  const g = new THREE.PlaneGeometry(h * 0.55, h); g.translate(0, h / 2, 0); const g2 = g.clone(); g2.rotateY(Math.PI / 2);
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute([...g.toNonIndexed().getAttribute('position').array, ...g2.toNonIndexed().getAttribute('position').array], 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute([...g.toNonIndexed().getAttribute('uv').array, ...g2.toNonIndexed().getAttribute('uv').array], 2));
  const m = new THREE.Mesh(geo, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `${P3} in vec3 position; in vec2 uv; uniform mat4 modelMatrix,viewMatrix,projectionMatrix; uniform float uT,uS; out vec2 vU; void main(){ vU=uv; vec3 p=position; p.x+=sin(uT*9.+p.y*30.)*.012*p.y*8.*uS; gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(p,1.); }`,
    fragmentShader: `${P3} in vec2 vU; out vec4 o; uniform float uT,uK; void main(){ vec2 p=vU-vec2(.5,0.); float y=vU.y; float w=.42*sqrt(max(y,0.))*(1.-y)*1.6; float d=abs(p.x)/max(w,1e-3);
      float a=(1.-smoothstep(.55,1.,d))*smoothstep(0.,.08,y)*(1.-smoothstep(.75,1.,y)); vec3 c=mix(vec3(1.,.95,.7),vec3(1.,.45,.1),smoothstep(.15,.8,y+d*.3)); o=vec4(c*a*uK*2.2,1.); }` }));
  m.frustumCulled = false; m.renderOrder = 8;
  return { mesh: m, set(t, k = 1) { U.uT.value = t; U.uK.value = k * (0.85 + 0.15 * Math.sin(t * 17) * Math.sin(t * 7.3)); m.scale.y = 0.9 + 0.12 * Math.sin(t * 11.3) + 0.06 * Math.sin(t * 23.1); m.visible = k > 0.01; } };
}

// ---------------------------------------------------------------- 燈籠: ribbed red paper lantern (body centre at origin)
export function redLanternGeo({ r = 0.2, h = 0.44, cap = 0.5, tassel = 0.32, emit = '#ff5a2a', ek = 1.6, color = '#c42a22', gold = '#c8952e', cord = 0 } = {}) {
  const B = builder(), prof = [];
  for (let i = 0; i <= 12; i++) { const a = -Math.PI / 2 + (i / 12) * Math.PI; prof.push(new THREE.Vector2(Math.max(Math.cos(a) * r, r * cap * 0.92), Math.sin(a) * h / 2)); }
  B.add(new THREE.LatheGeometry(prof, 18), new THREE.Matrix4(), { c: color, p: 11, e: emit, ek });
  for (const y of [-1, 1]) { B.cyl(r * cap, h * 0.09, 0, y * (h / 2 + h * 0.03), 0, { c: gold, p: 16 }, 'y', 12); B.cyl(r * cap * 1.08, h * 0.02, 0, y * (h / 2 + h * 0.075), 0, { c: '#2a1a10', p: 0 }, 'y', 12); }
  if (tassel) { B.cyl(0.006, tassel * 0.3, 0, -h / 2 - h * 0.08 - tassel * 0.15, 0, { c: '#d8a040', p: 0 }, 'y', 4); B.cyl(0.004, tassel * 0.7, 0, -h / 2 - h * 0.08 - tassel * 0.3 - tassel * 0.35, 0, { c: '#b81e18', p: 0 }, 'y', 6, 0.035 * r / 0.2); }
  if (cord) B.cyl(0.004, cord, 0, h / 2 + h * 0.1 + cord / 2, 0, { c: '#3a2a1c', p: 0 }, 'y', 4);
  return B.build();
}

// ---------------------------------------------------------------- 十分老街 + 平溪線
export const STREET = { seed: 17, z0: 5.2, z1: -48, xf: 4.5, fh: 1.75, uh: 1.6, depth: 3.6, signNear: -24, signClose: 2.5, lantY: 2.62, lantOut: -0.78 };
const WORDS = ['天燈', '雞翅', '老街', '冰品', '茶行', '香腸', '雜貨', '布丁', '許願', '米粉', '古早味', '民宿', '豆花', '燈籠'];
const HSIGN = ['十分天燈', '平溪老街', '林記雜貨', '阿婆香腸', '許願天燈', '陳家茶行', '十分冰店', '老街豆花'];
export function shophouseStreet(W, ctx, over = {}) {
  const S = { ...STREET, ...over }, R = rng(S.seed), B = builder(), lan = [], signs = [];
  const PAL = { brick: ['#9c4630', '#8a3d2b', '#ad5638', '#7c3a2c', '#94523a'], plaster: ['#c8c1b0', '#b5b3a8', '#d6c9ab', '#a7b0ab', '#cdb9a0'],
    tile: ['#2a2a2f', '#323138', '#3a3530'], wood: ['#4a3020', '#5a3a24', '#3a2618'], trim: '#ddd3bf', post: '#9a948a', board: ['#9e2622', '#1e1a17', '#e6dbc0', '#2f4f3f', '#7a2a1e'],
    awn: ['#a33b35', '#3f6b4f', '#8a4a3a', '#c4a86e', '#2f5a7a'], cloth: ['#ece6d8', '#6f8fb0', '#c8706a', '#e0c060', '#7a9a6a', '#d9d4e8'], shut: ['#3f5a4a', '#33475e', '#5a3a2a'] };
  let hi = 0;
  for (const s of [-1, 1]) { let z = S.z0 + (s > 0 ? -0.9 : 0);
    while (z > S.z1) { const w = 2.5 + R() * 1.6; house(s, z - w, z, hi++); z -= w; } }

  function house(s, za, zb, n) {
    const X = (out) => s * (S.xf + out);
    const bx = (o0, o1, y0, y1, z0, z1, o, rot) => B.box(Math.abs(o1 - o0), y1 - y0, z1 - z0, X((o0 + o1) / 2), (y0 + y1) / 2, (z0 + z1) / 2, o, rot);
    const w = zb - za, zc = (za + zb) / 2, nf = R() < 0.28 ? 3 : 2, fh = S.fh, uh = S.uh, H = fh + uh * (nf - 1), D = S.depth;
    const brick = R() < 0.55, wallC = brick ? pick(R, PAL.brick) : pick(R, PAL.plaster), wallP = brick ? 1 : 5, wood = pick(R, PAL.wood);
    const near = zb > S.signNear;
    // masses: shop behind the arcade, upper floors over it
    bx(1.0, D, 0, fh, za, zb, { c: wallC, p: wallP });
    bx(0, D, fh, H, za + 0.005, zb - 0.005, { c: wallC, p: wallP });
    bx(-0.06, 1.0, 0, 0.1, za, zb, { c: '#77726a', p: 10 });                                            // arcade floor
    bx(0.0, 1.0, fh - 0.08, fh, za, zb, { c: '#cfc6b2', p: 5 });                                        // arcade ceiling
    // arcade posts with plinth + capital
    const postC = brick ? wallC : PAL.post;
    for (const pz of [za + 0.17, zb - 0.17]) { bx(0.0, 0.3, 0.1, fh, pz - 0.15, pz + 0.15, { c: postC, p: wallP }); bx(-0.03, 0.33, 0.1, 0.42, pz - 0.18, pz + 0.18, { c: '#6f6a60', p: 5 }); bx(-0.03, 0.33, fh - 0.22, fh - 0.08, pz - 0.18, pz + 0.18, { c: PAL.trim, p: 5 }); }
    // shop front: lit opening framed in wood, shelves and goods as silhouettes
    const shopLit = R() < 0.88, shopE = pick(R, ['#ffb060', '#ffc27a', '#ffa04a', '#ffd9a0']);
    bx(0.985, 1.0, 0.12, fh - 0.12, za + 0.38, zb - 0.38, { c: '#3a2a1c', p: 7, e: shopLit ? shopE : null, ek: 0.75 });
    bx(0.93, 0.99, fh - 0.3, fh - 0.12, za + 0.34, zb - 0.34, { c: wood, p: 3 });
    for (const zz of [za + 0.36, zb - 0.36]) bx(0.93, 0.99, 0.1, fh - 0.12, zz - 0.04, zz + 0.04, { c: wood, p: 3 });
    const ns = 2 + Math.floor(R() * 2); for (let k = 0; k < ns; k++) bx(0.9, 0.98, 0.45 + k * 0.38, 0.48 + k * 0.38, za + 0.45, zb - 0.45, { c: '#2a1d14', p: 3 });
    // a table of goods in front (天燈 shop: little folded lanterns; food: steamers)
    if (R() < 0.75) { const tz0 = za + 0.5 + R() * 0.3, tz1 = Math.min(zb - 0.5, tz0 + 0.9 + R() * 0.6); bx(0.35, 0.85, 0.66, 0.72, tz0, tz1, { c: wood, p: 3 });
      for (const zz of [tz0 + 0.05, tz1 - 0.05]) bx(0.38, 0.82, 0.1, 0.66, zz - 0.025, zz + 0.025, { c: wood, p: 3 });
      const ng = 3 + Math.floor(R() * 4); for (let k = 0; k < ng; k++) { const gz = lerp(tz0 + 0.1, tz1 - 0.1, (k + 0.5) / ng), gh = 0.08 + R() * 0.14; bx(0.45 + R() * 0.15, 0.65 + R() * 0.12, 0.72, 0.72 + gh, gz - 0.06, gz + 0.06, { c: pick(R, ['#e8c070', '#c83a2a', '#f0e0c0', '#d88a3a', '#e0a0a0']), p: 0 }); } }
    // cornice between floors, and under the roof
    bx(-0.12, 0.05, fh - 0.03, fh + 0.1, za, zb, { c: PAL.trim, p: 5 }); bx(-0.06, 0.02, fh + 0.1, fh + 0.16, za, zb, { c: '#5a5249', p: 5 });
    // upper floors: windows with frames, 2×3 mullions, sills, lintels; lit tissue panes or closed shutters
    for (let f = 1; f < nf; f++) {
      const y0 = fh + uh * (f - 1) + 0.42, wh = uh - 0.72, nw = w > 3.3 ? 2 : w > 2.85 && R() < 0.5 ? 2 : 1, ww = nw === 2 ? Math.min(0.82, w * 0.27) : Math.min(1.25, w * 0.42);
      for (let k = 0; k < nw; k++) { const z = nw === 1 ? zc : lerp(za, zb, k === 0 ? 0.3 : 0.7), lit = R() < 0.72, e = pick(R, ['#ffc27a', '#ffb565', '#ffd59a', '#ffa860']);
        const arch = brick && R() < 0.35;
        bx(-0.006, 0.0, y0, y0 + wh, z - ww / 2, z + ww / 2, { c: lit ? '#e8c890' : '#22262e', p: lit ? 7 : 0, e: lit ? e : null, ek: 1.15 });
        const fr = 0.055;
        bx(-0.06, 0.0, y0 - fr, y0, z - ww / 2 - fr, z + ww / 2 + fr, { c: wood, p: 3 }); bx(-0.06, 0.0, y0 + wh, y0 + wh + fr, z - ww / 2 - fr, z + ww / 2 + fr, { c: wood, p: 3 });
        for (const zz of [z - ww / 2 - fr / 2, z + ww / 2 + fr / 2]) bx(-0.06, 0.0, y0, y0 + wh, zz - fr / 2, zz + fr / 2, { c: wood, p: 3 });
        const mc = nw === 1 ? 3 : 2; for (let m = 1; m < mc; m++) bx(-0.045, -0.006, y0, y0 + wh, z - ww / 2 + ww * m / mc - 0.012, z - ww / 2 + ww * m / mc + 0.012, { c: wood, p: 3 });
        for (let m = 1; m < 3; m++) bx(-0.045, -0.006, y0 + wh * m / 3 - 0.012, y0 + wh * m / 3 + 0.012, z - ww / 2, z + ww / 2, { c: wood, p: 3 });
        bx(-0.16, 0.0, y0 - 0.13, y0 - 0.06, z - ww / 2 - 0.11, z + ww / 2 + 0.11, { c: PAL.trim, p: 5 });                       // sill
        if (arch) { for (let a = 0; a < 7; a++) { const t = (a / 6) * Math.PI, rr = ww / 2 + 0.1; B.box(0.06, 0.1, 0.12, X(-0.03), y0 + wh + 0.06 + Math.sin(t) * 0.16, z + Math.cos(t) * rr, { c: '#c9b9a0', p: 5 }, [-s * 0 + (Math.cos(t)) * 0.9 * 0, 0, 0]); } }
        else bx(-0.07, 0.0, y0 + wh + fr, y0 + wh + 0.17, z - ww / 2 - 0.12, z + ww / 2 + 0.12, { c: brick ? '#6e3326' : '#e2d9c4', p: brick ? 1 : 5 });
        if (!lit) { const sc = pick(R, PAL.shut); for (const sd of [-1, 1]) { const hz = z + sd * (ww / 2 + fr), pw = ww / 2; const ang = -sd * s * 1.0;
          B.box(0.025, wh, pw, X(-0.07 - Math.sin(1.0) * pw / 2), y0 + wh / 2, hz + sd * Math.cos(1.0) * pw / 2, { c: sc, p: 3 }, [0, ang, 0]); } }
      }
      // balcony with balusters and a laundry pole (top floor, some houses)
      if (f === nf - 1 && (nf === 3 || R() < 0.3) && w > 2.7) { const yb = fh + uh * (f - 1) + 0.12, bo = -0.62;
        bx(bo, 0.0, yb - 0.08, yb, za + 0.12, zb - 0.12, { c: PAL.trim, p: 5 }); bx(bo, bo + 0.06, yb + 0.58, yb + 0.64, za + 0.12, zb - 0.12, { c: PAL.trim, p: 5 });
        for (let z = za + 0.18; z < zb - 0.14; z += 0.14) bx(bo + 0.01, bo + 0.05, yb, yb + 0.58, z - 0.018, z + 0.018, { c: '#cfc6b2', p: 5 });
        const py = yb + 1.12; B.cyl(0.015, w - 0.3, X(bo + 0.08), py, zc, { c: '#c9a46a', p: 13 }, 'z', 5);
        for (const zz of [za + 0.2, zb - 0.2]) bx(bo + 0.06, bo + 0.1, yb + 0.6, py, zz - 0.015, zz + 0.015, { c: '#8a6a44', p: 3 });
        let cz = za + 0.35; while (cz < zb - 0.5) { const cw = 0.22 + R() * 0.3, ch = 0.3 + R() * 0.32; bx(bo + 0.07, bo + 0.09, py - ch, py, cz, cz + cw, { c: pick(R, PAL.cloth), p: 0 }); cz += cw + 0.06 + R() * 0.12; } }
    }
    // a downpipe at one party wall, and window air-conditioners on some upper floors (it is a lived-in street)
    B.cyl(0.035, H - 0.1, X(-0.06), (H - 0.1) / 2 + 0.1, zb - 0.06, { c: '#6a6e72', p: 16 }, 'y', 6);
    if (R() < 0.4) { const ay = fh + 0.25 + (nf > 2 ? uh : 0), az = lerp(za, zb, R() < 0.5 ? 0.15 : 0.85); bx(-0.42, -0.02, ay, ay + 0.36, az - 0.28, az + 0.28, { c: '#d8d6cf', p: 16 });
      for (let k = 0; k < 5; k++) bx(-0.43, -0.41, ay + 0.06 + k * 0.055, ay + 0.08 + k * 0.055, az - 0.24, az + 0.24, { c: '#8a8c8c', p: 0 }); bx(-0.3, -0.02, ay - 0.06, ay - 0.03, az - 0.3, az + 0.3, { c: '#4a4a4a', p: 16 }); }
    // roof: pitched black tile (rows of overlapping strips, ridge cap with upturned ends, fire gables) or a parapet facade
    if (R() < 0.62) {
      const rise = 0.95 + R() * 0.25, ov = 0.42, ridgeO = 1.55, run = ridgeO + ov, L = Math.hypot(run, rise), a = Math.atan2(rise, run), tc = pick(R, PAL.tile);
      const nr = Math.ceil(L / 0.19);
      for (let r = 0; r < nr; r++) { const t = (r + 0.5) / nr, o = -ov + run * t, y = H + rise * t + 0.03;
        B.box(0.27, 0.035, w + 0.1, X(o), y, zc, { c: tc, p: 2 }, [0, 0, s * (a - 0.09)]); }
      B.box(Math.hypot(D - ridgeO + 0.3, rise), 0.04, w, X((ridgeO + D + 0.3) / 2), H + rise / 2 + 0.02, zc, { c: tc, p: 2 }, [0, 0, -s * Math.atan2(rise, D - ridgeO + 0.3)]);
      B.cyl(0.075, w + 0.08, X(ridgeO), H + rise + 0.07, zc, { c: '#1e1d22', p: 0 }, 'z', 6);
      for (const sd of [-1, 1]) B.box(0.1, 0.09, 0.32, X(ridgeO), H + rise + 0.14, zc + sd * (w / 2 + 0.02), { c: '#1e1d22', p: 0 }, [sd * -0.55, 0, 0]);
      bx(-ov - 0.04, -ov + 0.02, H - 0.13, H + 0.04, za - 0.05, zb + 0.05, { c: '#2a1e16', p: 3 });                  // fascia
      for (let z = za + 0.16; z < zb - 0.1; z += 0.3) bx(-ov + 0.02, 0.0, H - 0.1, H - 0.03, z - 0.03, z + 0.03, { c: wood, p: 3 }); // rafter ends
      // fire gable at the low-z end (the next house's covers the other): a cut wall following the roof, with a tile cap
      { const g = new THREE.Shape([[-ov - 0.1, H - 0.2], [ridgeO, H + rise + 0.16], [D, H + 0.2 + rise * 0.35], [D, H - 0.2]].map(([x, y]) => new THREE.Vector2(x, y)));
        const geo = new THREE.ExtrudeGeometry(g, { depth: 0.16, bevelEnabled: false }); geo.translate(0, 0, -0.08);
        const m = new THREE.Matrix4().makeScale(s, 1, 1).premultiply(new THREE.Matrix4().makeTranslation(s * S.xf, 0, za)); B.add(geo, m, { c: brick ? wallC : '#bdb6a6', p: wallP });
        const cl = Math.hypot(ridgeO + ov + 0.1, rise + 0.36), ca = Math.atan2(rise + 0.36, ridgeO + ov + 0.1);
        B.box(cl, 0.06, 0.24, X((ridgeO - ov - 0.1) / 2), H - 0.02 + (rise + 0.36) / 2 + 0.03, za, { c: '#222127', p: 2 }, [0, 0, s * ca]); }
    } else {
      // parapet facade (洋樓): pilasters, a parapet with coping, a raised pediment with a name plaque
      const pc = brick ? '#d9cdb6' : wallC;
      for (const zz of [za + 0.12, zb - 0.12]) bx(-0.1, 0.02, fh + 0.1, H + 0.62, zz - 0.11, zz + 0.11, { c: pc, p: 5 });
      bx(-0.06, 0.14, H, H + 0.55, za, zb, { c: wallC, p: wallP }); bx(-0.13, 0.2, H + 0.55, H + 0.64, za - 0.02, zb + 0.02, { c: PAL.trim, p: 5 });
      const pw = Math.min(1.3, w * 0.45); bx(-0.06, 0.14, H + 0.55, H + 1.0, zc - pw / 2, zc + pw / 2, { c: pc, p: 5 }); bx(-0.12, 0.18, H + 1.0, H + 1.08, zc - pw / 2 - 0.05, zc + pw / 2 + 0.05, { c: PAL.trim, p: 5 });
      for (let k = 0; k < 5; k++) { const z = lerp(za + 0.35, zb - 0.35, (k + 0.5) / 5); if (Math.abs(z - zc) > pw / 2 + 0.1) bx(-0.09, -0.06, H + 0.12, H + 0.45, z - 0.06, z + 0.06, { c: '#8a8274', p: 5 }); }
      bx(0.14, D, H, H + 0.12, za, zb, { c: '#2c2b30', p: 2 });
      if (near) signs.push({ text: pick(R, ['林', '陳', '吳', '李', '張', '王']), x: X(-0.075), y: H + 0.76, z: zc, ry: -s * Math.PI / 2, size: 0.0024, color: '#5a3a24', vertical: false, board: null });
    }
    // signs: a vertical light-box projecting from the upper floor (faces the camera, +z), a horizontal board over the arcade
    if (R() < 0.7) { const bc = pick(R, PAL.board), y0 = fh + 0.22, y1 = Math.min(H - 0.15, y0 + 1.15 + R() * 0.3), z = zb - 0.32, lit = R() < 0.6;
      bx(-0.78, -0.12, y0 - 0.03, y1 + 0.03, z - 0.035, z + 0.035, { c: '#1a1512', p: 0 });
      bx(-0.75, -0.15, y0, y1, z - 0.05, z + 0.05, { c: bc, p: 0, e: lit ? bc : null, ek: 0.55 });
      bx(-0.15, -0.0, y0 + 0.1, y0 + 0.16, z - 0.02, z + 0.02, { c: '#2a2420', p: 16 }); bx(-0.15, -0.0, y1 - 0.16, y1 - 0.1, z - 0.02, z + 0.02, { c: '#2a2420', p: 16 });
      if (near && zb < S.signClose) { const word = pick(R, WORDS); signs.push({ text: word.split('').join('\n'), x: X(-0.45), y: (y0 + y1) / 2, z: z + 0.056, ry: 0, size: Math.min(0.0042, 0.4 * (y1 - y0) / (word.length * 64)), color: bc === '#e6dbc0' ? '#7a1e18' : '#f2d48a', vertical: true, gain: lit ? 1.1 : 0.6 }); } }
    if (R() < 0.5) { const bc = pick(R, PAL.board), y0 = fh - 0.52, y1 = fh - 0.14;
      bx(-0.05, 0.0, y0, y1, za + 0.4, zb - 0.4, { c: bc, p: 0 }); bx(-0.07, 0.0, y0 - 0.03, y0, za + 0.38, zb - 0.38, { c: '#c8952e', p: 16 });
      if (near) { const hs = pick(R, HSIGN); signs.push({ text: hs, x: X(-0.055), y: (y0 + y1) / 2, z: zc, ry: -s * Math.PI / 2, size: Math.min(0.0026, 0.55 * (w - 1.0) / (hs.length * 64)), color: bc === '#e6dbc0' ? '#3a1a10' : '#f2d48a', vertical: false, gain: 0.7 }); } }
    else { const ac = pick(R, PAL.awn), aw = 0.72, aa = 0.42;                                                          // canvas awning with a valance
      B.box(aw, 0.02, w - 0.36, X(-aw / 2 * Math.cos(aa)), fh - 0.12 - Math.sin(aa) * aw / 2, zc, { c: ac, p: 8 }, [0, 0, s * aa]);
      bx(-aw * Math.cos(aa) - 0.01, -aw * Math.cos(aa) + 0.01, fh - 0.12 - Math.sin(aa) * aw - 0.15, fh - 0.12 - Math.sin(aa) * aw, za + 0.18, zb - 0.18, { c: ac, p: 8 }); }
    // red lanterns on the street wire, two per house
    for (const t of [0.27, 0.73]) lan.push({ x: X(S.lantOut), y: S.lantY, z: lerp(za, zb, t), ph: R() * TAU });
    // potted plants at some posts
    if (R() < 0.45) { const pz = zb - 0.5; B.cyl(0.11, 0.2, X(-0.18), 0.1, pz, { c: '#a0522d', p: 0 }, 'y', 8, 0.08); const lg = new THREE.IcosahedronGeometry(0.2, 0); B.add(lg, B.mtx(X(-0.18), 0.36, pz, [0, R() * 3, 0], [1, 1.2, 1]), { c: '#4a6e3a', p: 0 }); }
  }
  // the street wire the lanterns hang from
  for (const s of [-1, 1]) { const L = lan.filter((l) => Math.sign(l.x) === s).sort((a, b) => b.z - a.z);
    for (let i = 0; i < L.length - 1; i++) B.wire(new THREE.Vector3(L[i].x, S.lantY + 0.42, L[i].z), new THREE.Vector3(L[i + 1].x, S.lantY + 0.42, L[i + 1].z), 0.1, 0.008, { c: '#141110' }, 4);
    for (const l of L) B.cyl(0.004, 0.18, l.x, S.lantY + 0.33, l.z, { c: '#141110' }, 'y', 3); }
  // utility poles (concrete, hazard sleeve, crossarm, insulators, a transformer) and the lines between them
  const poles = [];
  for (const s of [-1, 1]) for (let z = (s < 0 ? -3.5 : -10); z > S.z1 + 2; z -= 13) { const x = s * (S.xf - 0.95); poles.push({ x, z, s });
    B.cyl(0.1, 7.2, x, 3.6, z, { c: '#8e8b84', p: 5 }, 'y', 8, 0.13); B.cyl(0.135, 1.3, x, 0.65, z, { c: '#d9a018', p: 9 }, 'y', 8);
    B.box(1.4, 0.1, 0.1, x - s * 0.3, 6.75, z, { c: '#5a4a3a', p: 3 }); for (const dx of [-0.6, -0.1, 0.4]) B.cyl(0.035, 0.12, x - s * 0.3 + dx, 6.87, z, { c: '#e8e4dc', p: 0 }, 'y', 6);
    if (Math.round(z) % 2 === 0) B.cyl(0.2, 0.55, x + s * 0.32, 5.9, z, { c: '#7d8288', p: 16 }, 'y', 10); }
  for (const s of [-1, 1]) { const ps = poles.filter((p) => p.s === s); for (let i = 0; i < ps.length - 1; i++) for (const dx of [-0.6, 0.4]) B.wire(new THREE.Vector3(ps[i].x - s * 0.3 + dx, 6.92, ps[i].z), new THREE.Vector3(ps[i + 1].x - s * 0.3 + dx, 6.92, ps[i + 1].z), 0.35, 0.012, { c: '#121010' }, 8); }
  { const a = poles.filter((p) => p.z < -20); for (let i = 0; i + 1 < a.length; i += 2) B.wire(new THREE.Vector3(a[i].x, 6.8, a[i].z), new THREE.Vector3(-a[i].x, 6.4, a[i].z - 3), 0.5, 0.012, { c: '#121010' }, 10); }
  // pavement either side of the track, the ballast bed, sleepers with tie plates, and the rails
  const ZC = (S.z0 + S.z1) / 2 - 1, ZL = S.z0 - S.z1 + 8;
  for (const s of [-1, 1]) B.box(S.xf - 1.55, 0.06, ZL, s * (1.55 + (S.xf - 1.55) / 2), 0.03, ZC, { c: '#5c574e', p: 10 });
  B.box(2.9, 0.07, ZL, 0, 0.035, ZC, { c: '#8a847a', p: 4 });
  for (const s of [-1, 1]) B.box(0.22, 0.02, ZL, s * 1.5, 0.03, ZC, { c: '#7a746a', p: 4 }, [0, 0, s * -0.35]);
  { const RR = rng(S.seed + 5); for (let i = 0; i < 150; i++) { const z = S.z0 + 3 - i * 0.6;
    B.box(2.0, 0.07, 0.2, (RR() - 0.5) * 0.04, 0.075, z, { c: pick(RR, ['#4a3424', '#3e2c20', '#55402e', '#5e4632']), p: 3 }, [0, (RR() - 0.5) * 0.03, 0]);
    for (const x of [-0.72, 0.72]) B.box(0.22, 0.014, 0.15, x, 0.117, z, { c: '#3a3836', p: 16 }); } }
  for (const x of [-0.72, 0.72]) { B.box(0.13, 0.016, ZL, x, 0.132, ZC, { c: '#4a4440', p: 16 }); B.box(0.026, 0.05, ZL, x, 0.165, ZC, { c: '#5a4c44', p: 16 }); B.box(0.066, 0.035, ZL, x, 0.207, ZC, { c: '#b9b8bc', p: 16 }); }
  const mesh = new THREE.Mesh(B.build(), kitMat(W, { trans: 0.06 })); mesh.frustumCulled = false;
  // red lanterns: one instanced mesh, swaying gently on the wire
  const LG = redLanternGeo({ r: 0.19, h: 0.4, ek: 1.7, tassel: 0.26 });
  const lmesh = new THREE.InstancedMesh(LG, kitMat(W, { inst: true, trans: 0.5 }), lan.length); lmesh.frustumCulled = false;
  const G = new THREE.Group(); G.add(mesh, lmesh);
  // sign lettering
  if (ctx) for (const sg of signs) { const t = ctx.text(sg.text, { size: 64, weight: 700, font: 'serif', color: sg.color, align: 'center', valign: 'middle', leading: 1.02, shadow: 0 }); const g = t.in3D(sg.size, { gain: sg.gain ?? 0.8 });
    t.show(1, { style: 'type', stagger: 0 }); g.position.set(sg.x, sg.y, sg.z); g.rotation.y = sg.ry; G.add(g); sg.t = t; }
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E3 = new THREE.Euler(), P = new THREE.Vector3(), SC = new THREE.Vector3(1, 1, 1);
  const api = { group: G, mesh, lanterns: lmesh, lan, signs, rail: { y: 0.225, x: 0.72 },
    update(t) { lan.forEach((l, i) => { const a = Math.sin(t * 0.9 + l.ph) * 0.05, b = Math.sin(t * 0.7 + l.ph * 1.3) * 0.04; Q.setFromEuler(E3.set(b, l.ph, a));
      P.set(l.x - Math.sin(a) * 0.3, l.y + 0.0, l.z + Math.sin(b) * 0.3); M4.compose(P, Q, SC); lmesh.setMatrixAt(i, M4); }); lmesh.instanceMatrix.needsUpdate = true; } };
  api.update(0);
  return api;
}

// ---------------------------------------------------------------- the S1 bamboo workshop, rebuilt for the dawn bookend
// Same footprint as before (floor 4.6×3.2 at z −0.4, posts at x ±2.2 / z 1.1, −1.9, desk at (0.55, 0.95, −0.2), lantern at
// (0.2, 2.25, 0.2)), now built like the reference: bamboo posts with nodes and rope lashings on stone footings, plank floor
// on joists, thatch over bamboo rafters with a ridge bundle, a shoji back wall, a desk with aprons and stretchers, a stool.
export function workshopKit(W) {
  const B = builder(), R = rng(31);
  const bam = (x, y0, y1, z, r = 0.075, c = '#9c9a58') => { B.cyl(r, y1 - y0, x, (y0 + y1) / 2, z, { c, p: 13 }, 'y', 10); for (let y = y0 + 0.35 + R() * 0.15; y < y1 - 0.1; y += 0.42 + R() * 0.12) B.cyl(r * 1.13, 0.03, x, y, z, { c: '#b8ad6a', p: 13 }, 'y', 10); };
  const bamH = (x0, x1, y, z, r = 0.055, axis = 'x', c = '#a59f5e') => { const L = Math.abs(x1 - x0); if (axis === 'x') { B.cyl(r, L, (x0 + x1) / 2, y, z, { c, p: 13 }, 'x', 8); for (let x = Math.min(x0, x1) + 0.4; x < Math.max(x0, x1) - 0.1; x += 0.5) B.cyl(r * 1.15, 0.025, x, y, z, { c: '#b8ad6a', p: 13 }, 'x', 8); }
    else { B.cyl(r, L, x0, y, (y + 0) * 0 + (x1 + z) / 2, { c, p: 13 }, 'z', 8); } };
  const rope = '#d8c39a';
  const lash = (x, y, z, r) => { for (const dy of [-0.06, -0.02, 0.02, 0.06]) B.add(new THREE.TorusGeometry(r * 1.2, 0.011, 4, 12), B.mtx(x, y + dy, z, [Math.PI / 2, 0, 0]), { c: rope, p: 0 });
    for (const sd of [-1, 1]) B.box(0.022, 0.2, 0.022, x, y, z + r * 1.15, { c: rope, p: 0 }, [0, 0, sd * 0.7]); };
  // platform: plank floor on joists, stone footings
  B.box(4.6, 0.08, 3.2, 0, 0.21, -0.4, { c: '#8a6440', p: 3 });
  B.box(4.62, 0.05, 0.08, 0, 0.165, 1.16, { c: '#5e4128', p: 3 });
  for (const z of [0.95, -0.4, -1.75]) B.box(4.4, 0.12, 0.12, 0, 0.11, z, { c: '#5a3e26', p: 3 });
  for (const x of [-1.5, 0, 1.5]) for (const z of [0.95, -1.75]) B.box(0.26, 0.1, 0.26, x, 0.05, z, { c: '#8f8a80', p: 5 });
  const posts = [[-2.2, 1.1], [2.2, 1.1], [-2.2, -1.9], [2.2, -1.9]];
  for (const [x, z] of posts) { B.box(0.34, 0.26, 0.34, x, 0.13, z, { c: '#9a958a', p: 5 }); bam(x, 0.25, 3.3, z, 0.085); lash(x, 0.42, z, 0.085); lash(x, 3.06, z, 0.085); }
  // beams: front & back plates along x, side beams along z, a ridge beam on two king posts
  for (const z of [1.1, -1.9]) bamH(-2.55, 2.55, 3.12, z, 0.06);
  for (const x of [-2.2, 2.2]) { B.cyl(0.055, 3.4, x, 3.2, -0.4, { c: '#a59f5e', p: 13 }, 'z', 8); bam(x, 3.2, 3.86, -0.4, 0.05); }
  const RY = 3.92, RZ = -0.4, ra = 0.42, run = 2.15;
  bamH(-2.75, 2.75, RY - 0.05, RZ, 0.06);
  // rafters (bamboo poles down each slope) and purlins, then thatch strips over them, a ridge bundle on top
  for (const sd of [-1, 1]) {
    for (let x = -2.6; x <= 2.61; x += 0.43) { const a = new THREE.Vector3(x, RY - 0.05, RZ), b = new THREE.Vector3(x, RY - 0.05 - Math.tan(ra) * run, RZ + sd * run); B.rod(a, b, 0.03, { c: '#a89a5a', p: 13 }, 6); }
    for (const t of [0.35, 0.7]) bamH(-2.7, 2.7, RY - 0.08 - Math.tan(ra) * run * t, RZ + sd * run * t, 0.035);
    const L = run / Math.cos(ra), nr = Math.ceil(L / 0.17);
    for (let r = 0; r < nr; r++) { const t = (r + 0.5) / nr, y = RY + 0.02 - Math.tan(ra) * run * t, z = RZ + sd * run * t;
      B.box(5.9 - (R() * 0.08), 0.06, 0.3, (R() - 0.5) * 0.06, y, z, { c: pick(R, ['#d2b47a', '#c4a46a', '#dcc08a']), p: 12 }, [sd * (ra - 0.08), 0, 0]); }
    B.box(5.95, 0.11, 0.16, 0, RY - Math.tan(ra) * run - 0.02, RZ + sd * (run + 0.02), { c: '#9a7e4c', p: 12 }, [sd * ra, 0, 0]);
  }
  B.cyl(0.11, 6.0, 0, RY + 0.08, RZ, { c: '#9a7e4c', p: 12 }, 'x', 10);
  for (const x of [-2.4, -0.8, 0.8, 2.4]) B.add(new THREE.TorusGeometry(0.125, 0.014, 4, 12), B.mtx(x, RY + 0.08, RZ, [0, Math.PI / 2, 0]), { c: rope, p: 0 });
  // shoji back wall: wooden frame, grid of thin bars, tissue panes, plank kickboard
  B.box(4.2, 2.6, 0.02, 0, 0.25 + 0.35 + 1.3, -1.86, { c: '#efe2c4', p: 15 });
  B.box(4.2, 0.35, 0.05, 0, 0.25 + 0.175, -1.85, { c: '#6b4a2e', p: 3 });
  for (let i = 0; i <= 6; i++) B.box(i % 3 === 0 ? 0.06 : 0.025, 2.65, 0.04, -2.1 + i * 0.7, 1.9, -1.83, { c: '#7a5634', p: 3 });
  for (let j = 0; j <= 7; j++) B.box(4.2, j === 0 || j === 7 ? 0.06 : 0.022, 0.04, 0, 0.6 + j * 0.37, -1.83, { c: '#7a5634', p: 3 });
  // desk: plank top, aprons, splayed legs, stretchers
  const DX = 0.55, DY = 0.95, DZ = -0.2;
  B.box(2.2, 0.06, 0.9, DX, DY, DZ, { c: '#7a5230', p: 3 });
  for (const z of [DZ - 0.38, DZ + 0.38]) B.box(1.95, 0.1, 0.03, DX, DY - 0.08, z, { c: '#5e3e24', p: 3 });
  for (const x of [DX - 1.0, DX + 1.0]) { for (const z of [DZ - 0.36, DZ + 0.36]) B.box(0.06, 0.7, 0.06, x, 0.6, z, { c: '#5e3e24', p: 3 }); B.box(0.04, 0.05, 0.72, x, 0.42, DZ, { c: '#5e3e24', p: 3 }); }
  B.box(2.0, 0.04, 0.04, DX, 0.42, DZ, { c: '#5e3e24', p: 3 });
  // on the desk: an ink stone, a brush rest (the brush itself is added by the caller), a small stack of tissue sheets, bamboo strips
  B.box(0.16, 0.03, 0.24, DX + 0.78, DY + 0.045, DZ - 0.15, { c: '#1e1c1e', p: 0 }); B.box(0.1, 0.012, 0.12, DX + 0.78, DY + 0.066, DZ - 0.12, { c: '#08080a', p: 0 });
  B.box(0.14, 0.02, 0.03, DX + 0.4, DY + 0.04, DZ + 0.17, { c: '#e8e0d0', p: 0 });
  for (let i = 0; i < 6; i++) B.box(0.34, 0.004, 0.26, DX - 0.72 + (R() - 0.5) * 0.02, DY + 0.033 + i * 0.005, DZ - 0.2, { c: pick(R, ['#f1e6cc', '#e9d8b4', '#bcd4ec']), p: 15 }, [0, (R() - 0.5) * 0.2, 0]);
  for (let i = 0; i < 7; i++) B.box(0.9, 0.008, 0.016, DX - 0.4 + (R() - 0.5) * 0.04, DY + 0.035, DZ - 0.33 + i * 0.022, { c: '#d6b37a', p: 13 }, [0, (R() - 0.5) * 0.06, 0]);
  // the stool Gary sat on, now empty
  const SX = -0.75, SZ = 0.05; B.box(0.42, 0.05, 0.36, SX, 0.72, SZ, { c: '#7a5230', p: 3 });
  for (const x of [-1, 1]) for (const z of [-1, 1]) B.box(0.04, 0.48, 0.04, SX + x * 0.16, 0.48, SZ + z * 0.13, { c: '#5e3e24', p: 3 }, [z * 0.06, 0, -x * 0.06]);
  for (const z of [-1, 1]) B.box(0.34, 0.03, 0.03, SX, 0.4, SZ + z * 0.13, { c: '#5e3e24', p: 3 });
  // a bundle of split bamboo leaning on the back post, a roll of tissue on the floor
  for (let i = 0; i < 9; i++) B.box(0.02, 2.0, 0.012, 1.95 + (R() - 0.5) * 0.12, 1.25, -1.6 + (R() - 0.5) * 0.08, { c: pick(R, ['#d6b37a', '#c9a46a', '#bf9a5c']), p: 13 }, [0.12 + (R() - 0.5) * 0.05, 0, 0.1 + (R() - 0.5) * 0.06]);
  B.add(new THREE.TorusGeometry(0.06, 0.012, 4, 10), B.mtx(1.95, 1.0, -1.55, [Math.PI / 2, 0, 0]), { c: rope, p: 0 });
  B.cyl(0.07, 0.5, -1.7, 0.32, -1.3, { c: '#f0e4c8', p: 15 }, 'x', 12);
  const mesh = new THREE.Mesh(B.build(), kitMat(W, { trans: 0.12 })); mesh.frustumCulled = false;
  // the hanging 燈籠 (its own material so its glow can breathe)
  const lanMat = kitMat(W, { trans: 0.6, emK: 0.5 });
  const lanMesh = new THREE.Mesh(redLanternGeo({ r: 0.2, h: 0.48, ek: 1, tassel: 0.34, cord: 0.62 }), lanMat);
  return { mesh, lanMesh, lanMat };
}
