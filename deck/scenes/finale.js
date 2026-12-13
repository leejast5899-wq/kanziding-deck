// 終章 — 《凌晨兩點的崁仔頂》T14 企畫提案總覽地圖
import * as THREE from 'three';
import { E, clamp } from '@engine/scene.js';
import { byId, SCRIPT } from '../script.js';
import { shell } from './lib/shell.js';

const S = byId('finale');
const GOLD = '#38BDF8', PAPERC = '#F7F3E8', DIM = '#9BB8D8', AMBER = '#FF9233';

export const finale = {
  id: S.id, title: S.title, enterWith: S.enterWith, bed: S.bed, beats: S.beats, notes: S.notes,
  create(ctx) {
    const { gfx, view } = ctx;
    const st = { ov: ctx.overlay(), post: null };
    const art = ctx.tex('keyart', { srgb: false });
    const bg = gfx.pass(`uniform sampler2D tA; uniform vec4 uView; uniform float uZ,uA,uT;
      void main(){ vec2 L=vec2(uView.x+vUv.x*uView.z, uView.y+(1.-vUv.y)*uView.w); vec2 q=L/vec2(1920.,1080.);
        vec2 c=vec2(.62,.44); vec2 u=(q-c)/uZ+c; vec3 a=texture(tA,vec2(u.x,1.-u.y)).rgb;
        float l=dot(a,vec3(.3,.59,.11)); a=mix(vec3(l),a,.78)*vec3(1.0,.94,.90);
        // Deep high-contrast documentary slate veil over left title/credit column & right 01-08 roadmap column
        float leftCol=1.-smoothstep(.38,.56,q.x);
        float rightCol=smoothstep(.48,.62,q.x);
        float veil=.76+.12*max(leftCol,rightCol)+.08*smoothstep(.45,1.05,length((q-vec2(.5))*vec2(1.25,1.)));
        vec3 night=vec3(.028,.055,.112); a=mix(a,night,clamp(veil,.74,.90));
        float g=fract(sin(dot(vUv*vec2(1920.,1080.)+uT,vec2(12.9898,78.233)))*43758.5453)-.5;
        o=vec4(a*uA+g*.010,1.); }`,
      { tA: art, uView: new THREE.Vector4(), uZ: 1.06, uA: 0, uT: 0 });

    const ov = st.ov, T = (str, o) => ov.add(ctx.text(str, { shadow: 0, valign: 'middle', order: 5, ...o }));
    const X = 150;
    const kick = T('終章　·　期末企畫十大要件一張地圖', { x: X + 86, y: 245, size: 20, weight: 300, color: GOLD, tracking: 0.45 });
    const kickRule = ov.add(new ctx.Panel({ x: X, y: 245, w: 64, h: 1, color: GOLD, order: 5 }));
    const title = T('凌晨兩點的崁仔頂', { x: X - 6, y: 350, size: 96, weight: 900, font: 'serif', color: PAPERC, tracking: 0.05 });
    const sub = T('基隆百年街屋魚市「糶手」的眼力與手藝去留', { x: X, y: 446, size: 26, weight: 500, font: 'serif', color: AMBER, tracking: 0.06 });
    const credit = T('第 14 組（T14）｜大傳 3B 李丞凱（B3233362）・孔祥暐（B3232056）｜指導：王毓莉老師', { x: X, y: 512, size: 18, weight: 300, color: DIM, tracking: 0.1 });

    const archiveItems = SCRIPT.filter((q) => q.slide);
    const LX = 1060, L0 = 215, LG = 76;
    const lessons = archiveItems.map((q, i) => ({
      no: T(String(i + 1).padStart(2, '0'), { x: LX, y: L0 + i * LG, size: 20, weight: 500, font: 'mono', color: GOLD, tracking: 0.08 }),
      t: T(q.title, { x: LX + 56, y: L0 + i * LG, size: 30, weight: 600, font: 'serif', color: PAPERC, tracking: 0.04 }),
      dot: ov.add(new ctx.Panel({ x: LX - 24, y: L0 + i * LG - 2, w: 5, h: 5, r: 2.5, color: AMBER, order: 5 })),
    }));
    const spineH = LG * Math.max(lessons.length - 1, 1);
    const spine = ov.add(new ctx.Panel({ x: LX - 22, y: L0, w: 1, h: spineH, color: GOLD, order: 4 }));

    const rule = ov.add(new ctx.Panel({ x: X, y: 685, w: 620, h: 1, color: GOLD, color2: 'rgba(0,0,0,0)', gradAngle: 0, order: 5 }));
    const close = T('在沒有紙本合約的騎樓下，一聲定音的信用與文化留存', { x: X, y: 735, size: 24, weight: 500, font: 'serif', color: '#ede5d5', tracking: 0.08 });
    const site = T('下學期續修實拍', { x: X - 4, y: 825, size: 68, weight: 700, font: 'serif', color: GOLD, tracking: 0.06 });
    const siteSub = T('15 分鐘長版（社會光明面／神腦／永續） × 10 分鐘內專題（PeoPo）', { x: X, y: 896, size: 18, weight: 300, color: DIM, tracking: 0.14 });

    const sh = shell(ctx, st, 'finale', { scrimStrength: 0 });
    return {
      update(s) {
        sh.update(s);
        const out = 1 - clamp(s.exit * 1.6);
        bg.u.uA.value = (0.25 + 0.75 * s.k(0, 0, 1.6, E.out2)) * out;
        bg.u.uZ.value = 1.075 - 0.075 * E.out3(clamp(s.t / 40));
        bg.u.uT.value = Math.floor(s.t * 24);
        const sh1 = (txt, a, z, style = 'fade') => txt.show(s.k(0, a, z, E.lin) * out, { style, by: style === 'blur' ? 'glyph' : 'line', stagger: style === 'blur' ? 0.5 : 0 });
        sh1(kick, 0.2, 1.0); kickRule.alpha(s.k(0, 0.2, 1.0, E.lin) * out);
        title.show(s.k(0, 0.4, 2.2, E.lin) * out, { style: 'blur', by: 'glyph', stagger: 0.55 });
        sh1(sub, 1.6, 2.6); credit.alpha = 0.8; sh1(credit, 2.0, 3.0);
        const spk = s.k(0, 1.0, 2.4, E.io2);
        spine.alpha(0.32 * spk * out); spine.set(LX - 22, L0, 1, spineH * spk);
        lessons.forEach((q, i) => {
          const a = 1.2 + i * 0.28, k = s.k(0, a, a + 0.65, E.lin) * out;
          q.no.show(k, { style: 'fade', by: 'line', stagger: 0 });
          q.t.show(k, { style: 'rise', by: 'line', stagger: 0 });
          q.dot.alpha(k);
        });
        const r = s.k(1, 0.3, 1.5, E.io3);
        rule.set(X, 685, 620 * r, 1); rule.alpha(0.7 * out * (r > 0 ? 1 : 0));
        close.show(s.k(1, 0.8, 1.8, E.lin) * out, { style: 'fade', by: 'line', stagger: 0 });
        site.show(s.k(1, 1.6, 3.2, E.lin) * out, { style: 'blur', by: 'glyph', stagger: 0.5 });
        siteSub.alpha = 0.85; siteSub.show(s.k(1, 2.6, 3.6, E.lin) * out, { style: 'fade', by: 'line', stagger: 0 });
      },
      render(rt, s) {
        bg.u.uView.value.set(view.x0, view.y0, view.w, view.h);
        bg.render(rt); if (st.post) st.post(rt, s); ov.render(rt);
      },
    };
  },
};
