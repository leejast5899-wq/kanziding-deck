// The overlay every scene shares, driven by deck/script.js. A story film, not a slide deck:
//  · fixed letterbox (100 px bars). Top bar: the place/time super on the left (like a film location card), source and
//    「示 意」 on the right. Bottom bar: the narration, always on, as plain centred subtitles.
//  · the picture carries only ONE thing: the lesson headline for the beat, warm paper serif, bottom-left.
//  · no question cards, no chapter numbers — scenes cut straight into each other (see transitions).
// Pure function of beat state.
import * as THREE from 'three';
import { reveal, scrim, E, clamp } from '@engine/scene.js';
import { byId, SCRIPT } from '../../script.js';
import { phoneLayer } from './phone.js';
import { FACTS } from '../../facts.js';

export const PAPER = '#F7F3E8';
export const BAR = 100;                     // letterbox bar height (logical px); picture = y 100 … 980
const L = 120;

export function shell(ctx, st, id, { headY = 930, heroY = 930, align = 'left', scrimMode = 'bl', scrimStrength = 0.5, headColor = PAPER } = {}) {
  const S = byId(id); if (!S) throw new Error('no script for ' + id);
  const cleanMode = typeof location !== 'undefined' && new URLSearchParams(location.search).has('clean');
  const ov = st.ov, n = S.beats.length;
  const sc = scrim(ctx, { mode: scrimMode, strength: scrimStrength });
  const cx = align === 'center' ? 960 : L;
  const bars = ctx.gfx.pass(`uniform float uH; void main(){ float y=vUv.y; float a=max(1.-smoothstep(uH-.0012,uH+.0012,y), smoothstep(1.-uH-.0012,1.-uH+.0012,y)); o=vec4(0.,0.,0.,a); }`,
    { uH: BAR / 1080 }, { blending: THREE.NormalBlending, transparent: true });

  const place = ov.add(ctx.text(S.place, { x: L, y: BAR / 2, size: matchMedia('(pointer:coarse)').matches ? 26 : 20, weight: 400, font: 'serif', color: PAPER, tracking: 0.22, valign: 'middle', order: 22, shadow: 0 }));
  const srcs = S.sources.map((f) => f && FACTS[f] ? ov.add(ctx.text('資料　' + FACTS[f].source, { x: 1500, y: BAR / 2, size: 16, weight: 400, color: PAPER, tracking: 0.06, align: 'right', valign: 'middle', order: 22, shadow: 0 })) : null);
  const tag = ov.add(ctx.text('示 意', { x: 1640, y: BAR / 2, size: 18, weight: 400, font: 'serif', color: PAPER, tracking: 0.5, align: 'right', valign: 'middle', order: 22, shadow: 0 }));
  const tagRule = ov.add(new ctx.Panel({ x: 1530, y: BAR / 2, w: 26, h: 1, r: 0, color: PAPER, order: 22 }));
  const heads = S.headlines.map((h, b) => h ? ov.add(ctx.text(h, { x: cx, y: b === S.heroBeat ? heroY : headY, size: b === S.heroBeat ? 92 : 70, weight: b === S.heroBeat ? 700 : 600, font: 'serif', color: headColor, align, valign: 'bottom', tracking: 0.02, maxWidth: 1500, leading: 1.2, order: 15, shadow: 0.35 })) : null);
  const touch = matchMedia('(pointer:coarse)').matches;   // phones: subtitles and place line one step larger
  const caps = S.captions.map((c) => ov.add(ctx.text(c, { x: 960, y: 1080 - BAR / 2, size: touch ? 34 : 27, weight: 500, font: 'sans', color: '#F7F3E8', align: 'center', valign: 'middle', maxWidth: touch ? 1560 : 1240, leading: 1.3, order: 22, shadow: 0.4 })));

  const phone = S.slide ? phoneLayer(ctx, S, { index: SCRIPT.filter((q) => q.slide).indexOf(S) + 1, total: SCRIPT.filter((q) => q.slide).length }) : null;

  const api = {
    S, heads, caps,
    // headline timing (seconds into each beat); scenes may override per beat via opts.headAt[b]
    update(s, { headAt = null } = {}) {
      if (cleanMode) {
        place.show(0); srcs.forEach((c) => c && c.show(0)); tag.show(0); tagRule.alpha(0);
        heads.forEach((h) => h && h.show(0)); caps.forEach((c) => c && c.show(0));
        sc.set(0); return;
      }
      const out = 1 - clamp(s.exit * 2);
      place.alpha = 0.55; place.show(s.k(0, 0.2, 1.4, E.lin) * out, { style: 'fade', by: 'line', stagger: 0 });
      srcs.forEach((c, b) => { if (!c) return; c.alpha = 0.42; reveal(c, s, b, { a: 1.6, z: 2.4, style: 'fade', by: 'line', stagger: 0 }); });
      let ta = 0; for (let b = 0; b < n; b++) if (S.illustration[b]) ta = Math.max(ta, s.k(b, 0.6, 1.4, E.lin) * (b + 1 < n ? 1 - s.k(b + 1, 0, 0.6, E.lin) : 1));
      ta *= out; tag.alpha = 0.5; tag.show(ta, { style: 'fade', by: 'line', stagger: 0 }); tagRule.alpha(ta * 0.35);
      heads.forEach((h, b) => { if (!h) return; const a = headAt?.[b] ?? (b === 0 ? 1.4 : 0.9), hero = b === S.heroBeat; reveal(h, s, b, { a, z: a + (hero ? 1.8 : 0.9), style: hero ? 'blur' : 'fade', by: 'glyph', stagger: hero ? 0.45 : 0.25 }); });
      caps.forEach((c, b) => reveal(c, s, b, { a: 0.15, z: 0.45, style: 'fade', by: 'line', stagger: 0 }));
      let w = 0; for (let b = 0; b < n; b++) if (heads[b]) { const a = headAt?.[b] ?? (b === 0 ? 1.4 : 0.9); w = Math.max(w, s.k(b, a - 0.3, a + 0.8, E.lin) * (b + 1 < n ? 1 - s.k(b + 1, 0, 0.8, E.lin) : 1)); }
      sc.set(scrimStrength * w * (1 - clamp(s.exit * 1.5)));
      if (phone) phone.update(s);
    },
    post(rt) { if (cleanMode) return; sc.draw(rt); if (phone) phone.draw(rt); bars.render(rt); },
  };
  const prevPost = st.post; st.post = (rt, s) => { if (prevPost) prevPost(rt, s); api.post(rt); };
  return api;
}
