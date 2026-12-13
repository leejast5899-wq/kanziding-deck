// Fallbacks used only by the dev entry while audio/transitions are built elsewhere.
export const NULL_AUDIO = { quiet: false, unlock() {}, mute() {}, get muted() { return false; }, emit() {}, hit() {}, param() {}, update() {}, running: () => false, stats: () => ({}) };
export const FALLBACK_TRANSITIONS = {
  fade: { dur: 0.8, create(ctx) { const p = ctx.gfx.pass('uniform sampler2D tA,tB; uniform float p; void main(){ o=mix(texture(tA,vUv),texture(tB,vUv),smoothstep(0.,1.,p)); }', { tA: null, tB: null, p: 0 }); return { render({ A, B, p: x, out }) { p.u.tA.value = A.texture; p.u.tB.value = B.texture; p.u.p.value = x; p.render(out); } }; } },
};
