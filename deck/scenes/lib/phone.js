// 每一課收尾的「手機投影片」：主角視角拿起手機 → 推進到螢幕滿版，看一張傳統投影片（這一課的重點）
// → 拉出 → 放下手機，回到場景最後一格。由 shell 在場景調色之後、字幕黑邊之前疊上去，所以場景本身的鏡頭、
// 轉場構圖都不受影響。純函數：只看 beat 狀態 s。
// 素材：deck/assets/pov_phone.webp（Codex 畫的雙手拿手機剪紙，art-src/pov/），螢幕框位置在 pov.js（tools/pov.py 產生）。
import * as THREE from 'three';
import { E, clamp, lerp } from '@engine/scene.js';
import { POV } from './pov.js';
import { phoneClock } from '@engine/engine/beatclock.js';

const PIC = { y: 100, h: 880 };              // picture area between the letterbox bars (logical px)
const INK = '#F7F3E8', SUB = '#93B4D4', BLUE = '#38BDF8', ORANGE = '#FF9233', PAGE = '#0B162C';

// brand marks for the reference row (simplified, drawn here — not the official artwork files)
const ICON = {
  openai: `<svg viewBox="0 0 24 24" fill="none" stroke="#111" stroke-width="1.5">${[0, 60, 120, 180, 240, 300].map((a) => `<rect x="9.2" y="2.6" width="5.6" height="11.6" rx="2.8" transform="rotate(${a} 12 12)"/>`).join('')}</svg>`,
  claude: `<svg viewBox="0 0 24 24">${Array.from({ length: 12 }, (_, i) => `<path d="M12 12 L11.1 ${i % 2 ? 4.2 : 2.2} Q12 ${i % 2 ? 3.4 : 1.4} 12.9 ${i % 2 ? 4.2 : 2.2} Z" fill="#D97757" transform="rotate(${i * 30 + 7} 12 12)"/>`).join('')}<circle cx="12" cy="12" r="2.2" fill="#D97757"/></svg>`,
  gemini: `<svg viewBox="0 0 24 24"><defs><linearGradient id="gmG" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#4285F4"/><stop offset=".55" stop-color="#9B72CB"/><stop offset="1" stop-color="#D96570"/></linearGradient></defs><path d="M12 1.5C12.7 7.4 16.6 11.3 22.5 12C16.6 12.7 12.7 16.6 12 22.5C11.3 16.6 7.4 12.7 1.5 12C7.4 11.3 11.3 7.4 12 1.5Z" fill="url(#gmG)"/></svg>`,
  copilot: `<svg viewBox="0 0 24 24"><defs><linearGradient id="cpA" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2D7CF6"/><stop offset="1" stop-color="#1DB9A6"/></linearGradient><linearGradient id="cpB" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F2A33A"/><stop offset="1" stop-color="#E4487F"/></linearGradient></defs><path d="M8.2 3h7.3c1.6 0 2.4 1.9 1.3 3l-6.6 6.9c-.6.6-1.4.9-2.2.9H4.5c-1.6 0-2.4-1.9-1.3-3L6 7.9 7.3 4c.2-.6.5-1 .9-1z" fill="url(#cpA)"/><path d="M15.8 21H8.5c-1.6 0-2.4-1.9-1.3-3l6.6-6.9c.6-.6 1.4-.9 2.2-.9h3.5c1.6 0 2.4 1.9 1.3 3L18 16.1 16.7 20c-.2.6-.5 1-.9 1z" fill="url(#cpB)"/></svg>`,
};
// rasterise an inline SVG mark into a texture once (shared by every slide)
const TEXC = new Map();
function iconTex(svg) {
  if (TEXC.has(svg)) return TEXC.get(svg);
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.NoColorSpace; tex.flipY = false;
  const im = new Image(); im.onload = () => { const g = cv.getContext('2d'); g.clearRect(0, 0, 128, 128); g.drawImage(im, 0, 0, 128, 128); tex.needsUpdate = true; };
  im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" '));
  TEXC.set(svg, tex); return tex;
}
const VEND = [['openai', 'OpenAI'], ['claude', 'Claude'], ['gemini', 'Gemini'], ['copilot', 'Copilot']];

// words on the slide page come from deck.json "slide": { "lesson": "第 {n} 課", "footer": "…", "refs": "參考資料" }
// (defaults: the film's card title · subtitle, an English "References" label)
function slideWords() {
  const D = (typeof window !== 'undefined' && window.__DECK) || {}, c = D.card || {}, w = D.slide || {};
  return { lesson: w.lesson || '{n}', footer: w.footer ?? [c.title, c.sub].filter(Boolean).join('　·　'), refs: w.refs || 'References' };
}

export function phoneLayer(ctx, S, { index = 1, total = 11 } = {}) {
  const { gfx, view } = ctx, sl = S.slide, pb = S.phoneBeat, D = S.beats[pb].dur;
  const has = !!(window.__ASSETS || {}).pov_phone;
  const hand = has ? ctx.tex('pov_phone', { srgb: false }) : null;
  const IMG = has ? POV.img : [1536, 1024], SCR = has ? POV.screen : [400, 300, 736, 339];   // [x, y, w, h] image px, y down

  // ---- the slide: a traditional 16:9-ish deck page laid out over the picture area, rendered into its own target
  // the page is drawn into its own target only while it is seen THROUGH the phone (8-bit, supersampled ×1.25, mipmapped so
  // the small, tilted phone doesn't shimmer); once the phone fills the frame the page is drawn straight onto the screen
  const srt = gfx.target({ scale: 1.25, type: THREE.UnsignedByteType, mips: true }), sov = ctx.overlay();
  const fill = gfx.pass(`uniform vec3 uC; void main(){ vec2 q=vUv; float g=smoothstep(.12,1.,length((q-vec2(.5))*vec2(1.25,1.))); vec3 bg=uC*(1.-g*.32); bg+=vec3(.08,.24,.40)*smoothstep(.70,0.,length(q-vec2(.16,.18)))*.34; bg+=vec3(.38,.18,.04)*smoothstep(.62,0.,length(q-vec2(.86,.20)))*.26; o=vec4(bg,1.); }`, { uC: new THREE.Color(PAGE) });
  const X = 150, num = String(index).padStart(2, '0');
  const P = (o) => sov.add(new ctx.Panel(o));
  P({ x: 0, y: PIC.y, w: 1920, h: 8, color: BLUE, color2: ORANGE, gradAngle: 0, order: 1 });       // top bright-blue -> warm-orange band
  P({ x: X, y: 1080 - PIC.y - 86, w: 1920 - 2 * X, h: 1, color: '#243B61', order: 1 });           // subtle indigo footer rule
  const WORDS = slideWords();
  const hasPhoto = !!(sl.photo && (window.__ASSETS || {})[sl.photo]);
  const kick = sov.add(ctx.text(`${WORDS.lesson.replace('{n}', num)}　${S.title}`, { x: X, y: 174, size: 25, weight: 600, font: 'mono', color: BLUE, tracking: 0.16, valign: 'middle', order: 2, shadow: 0 }));
  const title = sov.add(ctx.text(sl.title, { x: X, y: 214, size: hasPhoto ? 72 : 78, weight: 900, font: 'serif', color: INK, tracking: 0.02, valign: 'top', maxWidth: 1620, leading: 1.15, order: 2, shadow: 0 }));
  const big = sov.add(ctx.text(num, { x: 1920 - X + 10, y: hasPhoto ? 228 : 560, size: hasPhoto ? 196 : 390, weight: 600, font: 'mono', color: '#142544', tracking: -0.04, align: 'right', valign: 'middle', order: 1, shadow: 0 }));
  const rule = P({ x: X, y: hasPhoto ? 336 : 352, w: 128, h: 6, color: ORANGE, order: 2 });
  const n = sl.points.length, gap = hasPhoto ? (n > 3 ? 112 : 132) : (n > 3 ? 104 : 124), y0 = hasPhoto ? 426 : 438;
  const pts = sl.points.map((t, i) => ({
    dot: P({ x: X + 4, y: y0 + i * gap - 9, w: 18, h: 18, r: 4, color: i === 0 ? ORANGE : BLUE, order: 2 }),
    t: sov.add(ctx.text(t, { x: X + 48, y: y0 + i * gap, size: hasPhoto ? 36 : 46, weight: 500, font: 'sans', color: INK, tracking: 0.01, valign: 'middle', maxWidth: hasPhoto ? 820 : 1560, leading: 1.32, order: 2, shadow: 0 })),
  }));
  // Right-side editorial photo card (1200x800 exact 3:2) with caption & source credit
  let photoCard = null;
  if (hasPhoto) {
    const cx = 1060, cy = 352, cw = 710, ch = 518, pad = 14, pw = cw - pad * 2, ph = Math.round(pw / 1.5);
    const pTex = ctx.tex(sl.photo, { srgb: false });
    pTex.flipY = false;
    const frame = P({ x: cx, y: cy, w: cw, h: ch, r: 14, color: '#0F1F3D', stroke: '#2A4570', strokeW: 2, shadow: 0.26, order: 2, alpha: 0 });
    const bar = P({ x: cx + 18, y: cy, w: 132, h: 5, r: 2, color: ORANGE, order: 3, alpha: 0 });
    const pic = sov.add(new ctx.Img(pTex, { x: cx + pad, y: cy + pad, w: pw, h: ph, r: 8, order: 3, alpha: 0 }));
    const capTxt = sl.photoCap ? sov.add(ctx.text(sl.photoCap, { x: cx + pad + 2, y: cy + pad + ph + 26, size: 20, weight: 400, font: 'sans', color: '#B8CDE4', tracking: 0.03, valign: 'middle', maxWidth: pw - 4, order: 3, shadow: 0 })) : null;
    photoCard = { frame, bar, pic, capTxt };
  }
  const foot = sov.add(ctx.text(WORDS.footer, { x: X, y: 1080 - PIC.y - 46, size: 22, weight: 400, font: 'sans', color: SUB, tracking: 0.10, valign: 'middle', order: 2, shadow: 0 }));
  // reference row: the label is part of the slide; the icon chips are real links laid over the slide once it fills the frame
  const RY = 846, touch = matchMedia('(pointer:coarse)').matches, CH = touch ? 100 : 64, CG = touch ? 24 : 18;
  const refs = sl.refs ? VEND.filter(([v]) => sl.refs[v]) : [];
  const refLbl = refs.length ? sov.add(ctx.text(WORDS.refs, { x: X, y: RY, size: 22, weight: 500, color: SUB, tracking: 0.3, valign: 'middle', order: 2, shadow: 0 })) : null;
  // the chips are PAINTED into the slide (card + logo), so they zoom, catch the glass sheen and fade with the page;
  // an invisible link of the same size sits exactly on top of each one to make it clickable
  const chips = refs.map(([v, name], i) => {
    const x = X + 150 + i * (CH + CG), y = RY - CH / 2;
    const card = P({ x, y, w: CH, h: CH, r: CH * 0.22, color: '#fffdf8', stroke: '#d8d4c8', strokeW: 1.5, shadow: 0.05, order: 2 });
    const img = sov.add(new ctx.Img(iconTex(ICON[v]), { x: x + CH * 0.22, y: y + CH * 0.22, w: CH * 0.56, h: CH * 0.56, order: 3 }));
    return { x, card, img, L: ctx.link({ href: sl.refs[v][0], cls: 'ref', html: '<span></span>', title: `${name}：${sl.refs[v][1]}` }) };
  });
  const page = sov.add(ctx.text(`${num} / ${String(total).padStart(2, '0')}`, { x: 1920 - X, y: 1080 - PIC.y - 46, size: 22, weight: 500, font: 'mono', color: '#9a9fac', align: 'right', valign: 'middle', order: 2, shadow: 0 }));

  // ---- background: cheap depth-of-field (1/8 res tent blur) + dim, then the phone & hands composite
  const small = gfx.target({ scale: 0.125 });
  const down = gfx.pass(`uniform sampler2D tA; uniform vec2 uPx; void main(){ vec3 c=vec3(0.); for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++) c+=texture(tA,vUv+vec2(x,y)*uPx*2.).rgb; o=vec4(c/25.,1.); }`, { tA: null, uPx: new THREE.Vector2() });
  const back = gfx.pass(`uniform sampler2D tA; uniform vec2 uPx; uniform float uA,uDim; void main(){ vec3 c=vec3(0.); for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++) c+=texture(tA,vUv+vec2(x,y)*uPx).rgb; c/=9.;
      float v=1.-.35*smoothstep(.35,.95,length((vUv-.5)*vec2(1.6,1.))); o=vec4(c*(1.-uDim)*v,uA); }`,
    { tA: null, uPx: new THREE.Vector2(), uA: 0, uDim: 0 }, { blending: THREE.NormalBlending, transparent: true });
  const comp = gfx.pass(`uniform sampler2D tH,tS; uniform float uHas,uOn,uK,uGlare,uLit,uFull; uniform vec4 uView,uScr; uniform vec2 uImg,uC;
    float sdBox(vec2 p,vec2 b,float r){ vec2 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
    void main(){
      vec2 L=vec2(uView.x+vUv.x*uView.z, uView.y+(1.-vUv.y)*uView.w);          // logical px (y down)
      vec2 sc=uScr.xy+uScr.zw*.5; vec2 I=(L-uC)/uK+sc;                           // image px (y down)
      float px=1./uK;                                                             // one screen pixel in image px
      vec4 col=vec4(0.);
      if(uHas>.5){ if(I.x>0.&&I.y>0.&&I.x<uImg.x&&I.y<uImg.y) col=texture(tH,vec2(I.x/uImg.x,1.-I.y/uImg.y)); }
      else { float b=sdBox(I-sc,uScr.zw*.5+vec2(26.,22.),34.); col=vec4(vec3(.09,.09,.11),1.-smoothstep(-px,px,b)); }
      float rr=min(uScr.z,uScr.w)*.06*(1.-uFull), d=sdBox(I-sc,uScr.zw*.5-1.,rr), m=mix(1.-smoothstep(-px,px,d),1.,uFull);
      // through the phone the page follows the glass; at the end of the push-in it settles onto the picture area 1:1
      if(m>0.){ vec2 q=mix((I-uScr.xy)/uScr.zw, vec2(L.x/1920.,(L.y-${PIC.y.toFixed(1)})/${PIC.h.toFixed(1)}), uFull); vec2 Sl=vec2(q.x*1920.,${PIC.y.toFixed(1)}+q.y*${PIC.h.toFixed(1)});
        vec3 s=texture(tS,vec2((Sl.x-uView.x)/uView.z,1.-(Sl.y-uView.y)/uView.w)).rgb*uLit;
        float gl=smoothstep(.16,.0,abs(q.x+q.y*.55-.42))*.35+smoothstep(.0,1.,1.-q.y)*.08;   // a soft diagonal sheen on the glass
        s+=uGlare*gl*vec3(1.,.98,.95)*.12; col=vec4(mix(col.rgb,s,m),max(col.a,m)); }
      o=vec4(col.rgb,col.a*uOn); }`,
    { tH: hand, tS: srt.texture, uHas: has ? 1 : 0, uOn: 0, uK: 1, uGlare: 1, uLit: 1, uFull: 0, uView: new THREE.Vector4(), uScr: new THREE.Vector4(...SCR), uImg: new THREE.Vector2(...IMG), uC: new THREE.Vector2() },
    { blending: THREE.NormalBlending, transparent: true });

  // resting pose: hands wide enough that the sleeves leave the frame at both sides; zoomed: screen covers the picture area
  const kz = Math.max(1920 / SCR[2], PIC.h / SCR[3]) * 1.035;
  const st = { on: 0, up: 0, zoom: 0 };
  return {
    update(s) {
      if (!(s.p[pb] > 0)) { st.on = 0; return; }
      // presenting by hand (not autoplay): hold on the full slide until the presenter moves on; autoplay plays the pull-out
      // the slide's clock (beatclock.js): manual / paused (K) hold the complete slide; autoplay dwells for the reading time
      const T = phoneClock(s.since[pb] || 0, S.beats[pb], { auto: !!(ctx.deck && ctx.deck.auto), held: !!(ctx.deck && ctx.deck.held) });
      const K = (a, z, e) => e(clamp((T - a) / Math.max(1e-4, z - a)));
      const up = K(0, 1.1, E.out3) * (1 - K(D - 1.05, D - 0.05, E.in3));
      const zoom = K(1.0, 2.1, E.io3) * (1 - K(D - 2.1, D - 1.1, E.io3));
      st.on = up > 0.001 ? 1 : 0; st.up = up; st.zoom = zoom;
      const tIn = 2.0;
      kick.show(K(0.2, 0.9, E.lin), { style: 'fade', by: 'line', stagger: 0 });
      title.show(K(tIn, tIn + 0.8, E.lin), { style: 'rise', by: 'line', stagger: 0 });
      rule.alpha(K(tIn + 0.3, tIn + 0.9, E.lin));
      if (photoCard) {
        const kp = K(tIn + 0.4, tIn + 1.1, E.out2);
        photoCard.frame.alpha(kp);
        photoCard.bar.alpha(kp);
        photoCard.pic.alpha(kp);
        if (photoCard.capTxt) photoCard.capTxt.show(K(tIn + 0.7, tIn + 1.3, E.lin), { style: 'fade', by: 'line', stagger: 0 });
      }
      pts.forEach((q, i) => { const a = tIn + 0.8 + i * 1.0; q.t.show(K(a, a + 0.6, E.lin), { style: 'rise', by: 'line', stagger: 0 }); q.dot.alpha(K(a, a + 0.3, E.lin)); });
      big.show(K(1.6, 2.6, E.lin), { style: 'fade', by: 'line', stagger: 0 });
      foot.show(1, { style: 'fade', by: 'line', stagger: 0 }); page.show(1, { style: 'fade', by: 'line', stagger: 0 });
      // hand-held drift (fades out as we push in), rise from below
      const bob = (1 - zoom) * up, t = s.t;
      const cx = lerp(960 + Math.sin(t * 0.7) * 6 * bob, 960, zoom), cy = lerp(1080 + 640, 560 + Math.sin(t * 0.9 + 1) * 5 * bob, up);
      const C = comp.u; C.uC.value.set(cx, lerp(cy, 540, zoom)); const k0 = Math.max(1.25, (view.w + 40) / IMG[0]); C.uK.value = lerp(k0, kz, zoom); C.uGlare.value = 1 - zoom; C.uFull.value = E.io3(clamp((zoom - 0.82) / 0.18)); st.full = zoom >= 0.999 && C.uOn.value >= 0.999; C.uLit.value = lerp(0.96, 1, zoom);
      C.uOn.value = clamp(up * 4) * (1 - clamp(s.exit * 3));
      back.u.uA.value = clamp(up * 1.6) * (1 - clamp(s.exit * 3)); back.u.uDim.value = 0.42;
      // reference row: label after the last point; chips only while the slide fills the frame (so they are clickable where drawn)
      const aR = tIn + 0.8 + n * 1.0 + 0.2;
      if (refLbl) refLbl.show(K(aR, aR + 0.6, E.lin), { style: 'fade', by: 'line', stagger: 0 });
      chips.forEach((ch, i) => { const k = K(aR + 0.1 + i * 0.12, aR + 0.5 + i * 0.12, E.lin); ch.card.alpha(k); ch.img.alpha(k); });
      const k = C.uK.value, ca = clamp((zoom - 0.92) / 0.08) * C.uOn.value * K(aR + 0.2, aR + 0.8, E.lin);
      for (const c of chips) {
        const qx = c.x / 1920, qy = (RY - CH / 2 - PIC.y) / PIC.h;                       // slide px → screen-logical px
        const ix = SCR[0] + qx * SCR[2] - (SCR[0] + SCR[2] / 2), iy = SCR[1] + qy * SCR[3] - (SCR[1] + SCR[3] / 2);
        const f = C.uFull.value;
        const px0 = C.uC.value.x + ix * k, py0 = C.uC.value.y + iy * k, px1 = c.x, py1 = RY - CH / 2;
        c.L.place(lerp(px0, px1, f), lerp(py0, py1, f), ca, lerp(k * SCR[2] / 1920, 1, f));
      }
    },
    draw(rt) {
      if (!st.on) return;
      const v = view; comp.u.uView.value.set(v.x0, v.y0, v.w, v.h);
      // blur the finished scene frame behind the phone
      down.u.tA.value = rt.texture; down.u.uPx.value.set(1 / rt.width, 1 / rt.height); down.render(small);
      back.u.tA.value = small.texture; back.u.uPx.value.set(1 / small.width, 1 / small.height); back.render(rt);
      // full frame: the page straight onto the screen at native resolution (crisp text, nothing magnified)
      if (st.full) { fill.render(rt); sov.render(rt); return; }
      fill.render(srt); sov.render(srt);
      comp.render(rt);
    },
  };
}
