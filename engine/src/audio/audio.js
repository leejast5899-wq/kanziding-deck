// Procedural score and sound effects for the Vision 2030 deck. No audio files: every sound is synthesized by bank.js.
import { createBank, PADF, R0, INSTR, HIT_VARIANTS } from './bank.js';
import { rng, seedOf, clamp, TAU } from './dsp.js';
import { musicPlan, b64ToBuffer, loopEndFor } from './music.js';
import { sfxPlan, pickNext, nextDelay } from './ambience.js';

// ---- just-intonation harmony in one key (D)
const CH = {
  I: [1, 5 / 4, 3 / 2], Isus: [1, 9 / 8, 3 / 2], Iadd9: [1, 5 / 4, 3 / 2, 9 / 4], ii: [10 / 9, 4 / 3, 5 / 3], iii: [5 / 4, 3 / 2, 15 / 8],
  IV: [4 / 3, 5 / 3, 2], IVadd9: [4 / 3, 5 / 3, 2, 3], V: [3 / 2, 15 / 8, 9 / 4], vi: [5 / 3, 2, 5 / 2], i: [1, 6 / 5, 3 / 2],
  bVI: [8 / 5, 2, 12 / 5], bVII: [9 / 5, 9 / 4, 27 / 10], tense: [1, 16 / 15, 3 / 2], sus4: [1, 4 / 3, 3 / 2],
};
const PENTA = [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3];
const hz = (ratio, oct = 1) => R0 * ratio * oct;
const DEFAULT_BEATS = { title: 2, journey: 5, book: 3, hackathon: 4, research: 5, roadmap: 5, vision: 3 };

// ---------------------------------------------------------------- engine (one per AudioContext)
function createEngine(ctx, bank) {
  const gain = (v = 1) => { const g = ctx.createGain(); g.gain.value = v; return g; };
  const E = { ctx, bank, get now() { return ctx.currentTime; } };
  E.sum = gain(1);
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -16; comp.knee.value = 8; comp.ratio.value = 4; comp.attack.value = 0.005; comp.release.value = 0.25;
  const makeup = gain(0.6), clip = ctx.createWaveShaper();
  { const n = 4097, c = new Float32Array(n), a = 0.62, b = 0.36; for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1, m = Math.abs(x); c[i] = Math.sign(x) * (m < a ? m : a + b * Math.tanh((m - a) / b)); } clip.curve = c; }
  E.master = gain(1);
  E.sum.connect(comp); comp.connect(makeup); makeup.connect(clip); clip.connect(E.master); E.master.connect(ctx.destination);
  E.bedBus = gain(0.5); E.hitBus = gain(0.45); E.trBus = gain(0.5);
  for (const b of [E.bedBus, E.hitBus, E.trBus]) b.connect(E.sum);
  E.hallIn = gain(1); E.roomIn = gain(1);
  let hallOn = false, roomOn = false;
  const fit = (b) => {
    if (!b || b.sampleRate === ctx.sampleRate) return b;
    const k = ctx.sampleRate / b.sampleRate, len = Math.floor(b.length * k), out = ctx.createBuffer(b.numberOfChannels, len, ctx.sampleRate);
    for (let c = 0; c < b.numberOfChannels; c++) { const src = b.getChannelData(c), dst = out.getChannelData(c); for (let i = 0; i < len; i++) { const x = i / k, j = x | 0, f = x - j; dst[i] = (src[j] || 0) + ((src[j + 1] || 0) - (src[j] || 0)) * f; } }
    return out;
  };
  E.wire = () => {
    for (const [on, key, input, lvl] of [[hallOn, 'ir.hall', E.hallIn, 0.85], [roomOn, 'ir.room', E.roomIn, 0.7]]) {
      if (on) continue;
      const b = fit(bank.get(key)); if (!b) { bank.need(key); continue; }
      const cv = ctx.createConvolver(); cv.buffer = b; const g = gain(lvl); input.connect(cv); cv.connect(g); g.connect(E.sum);
      if (key === 'ir.hall') hallOn = true; else roomOn = true;
    }
  };
  E.hold = (p, t) => { try { if (p.cancelAndHoldAtTime) p.cancelAndHoldAtTime(t); else { const v = p.value; p.cancelScheduledValues(t); p.setValueAtTime(v, t); } } catch (e) { /* ignore */ } };
  // one-shot buffer playback; returns handle or null
  E.play = (buf, when, { g = 1, rate = 1, pan = 0, dest = E.hitBus, lp = 0, hp = 0, dur = 0, atk = 0, rel = 0, offset = 0, hall = 0, room = 0 } = {}) => {
    if (!buf) return null;
    const t = Math.max(when, ctx.currentTime), src = ctx.createBufferSource(); src.buffer = buf; src.playbackRate.value = rate;
    let node = src; const nodes = [src];
    if (lp) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; f.Q.value = 0.5; node.connect(f); node = f; nodes.push(f); }
    if (hp) { const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp; f.Q.value = 0.5; node.connect(f); node = f; nodes.push(f); }
    const G = gain(g); node.connect(G); node = G; nodes.push(G);
    if (pan) { const p = ctx.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); node.connect(p); node = p; nodes.push(p); }
    node.connect(dest);
    if (hall) { const s = gain(hall); node.connect(s); s.connect(E.hallIn); nodes.push(s); }
    if (room) { const s = gain(room); node.connect(s); s.connect(E.roomIn); nodes.push(s); }
    if (atk) { G.gain.setValueAtTime(0, t); G.gain.linearRampToValueAtTime(g, t + atk); }
    src.start(t, offset);
    if (dur) { if (rel) { G.gain.setValueAtTime(g, t + Math.max(0, dur - rel)); G.gain.linearRampToValueAtTime(0, t + dur); } src.stop(t + dur + 0.03); }
    src.onended = () => { for (const n of nodes) { try { n.disconnect(); } catch (e) { /* ignore */ } } };
    return { src, g: G.gain, t };
  };
  // pitched instrument note from the nearest rendered octave
  E.note = (inst, f, when, o = {}) => {
    const octs = INSTR[inst]; if (!octs) return null;
    let best = octs[0], bd = 9;
    for (const oc of octs) { const d = Math.abs(Math.log2(f / (R0 * oc))); if (d < bd) { bd = d; best = oc; } }
    const key = `ins.${inst}.${best}`, b = bank.get(key);
    if (!b) { bank.need(key); return null; }
    return E.play(b, when, { ...o, rate: f / (R0 * best) });
  };
  const last = {}, recent = [];
  E.hit = (name, when, { gain: gn = 1, pitch = 1, pan = 0, dest = E.hitBus, v = null, lp = 0, hall = 0.12, room = 0.15, dur = 0 } = {}) => {
    const nv = HIT_VARIANTS[name]; if (!nv) return null;
    let k = v == null ? ((last[name] ?? -1) + 1 + (nv > 2 ? 1 : 0)) % nv : v % nv; last[name] = k;
    let b = bank.get(`hit.${name}.${k}`);
    if (!b) { bank.need(`hit.${name}.${k}`); for (let i = 0; i < nv && !b; i++) b = bank.get(`hit.${name}.${i}`); }
    if (!b) return null;
    const p = +pitch || 1, rate = p < 0 ? Math.pow(2, p / 12) : p;
    return E.play(b, when, { g: clamp(gn, 0, 1.6), rate: clamp(rate, 0.25, 4), pan, dest, lp, hall, room, dur });
  };
  E.hitNow = (name, o = {}) => {
    const t = ctx.currentTime;
    if (t - (last['@' + name] ?? -9) < 0.025) return null;
    while (recent.length && t - recent[0] > 0.12) recent.shift();
    if (recent.length > 24) return null;
    recent.push(t); last['@' + name] = t;
    return E.hit(name, t, o);
  };
  return E;
}

// ---------------------------------------------------------------- looped pad voice
class Voice {
  constructor(E, name, f, { g = 0.1, atk = 2, lp = 0, hp = 0, q = 0.6, pan = 0, dest, drift = 0.18, seed = 1, hall = 0 } = {}) {
    Object.assign(this, { E, name, f, g, atk, lp, hp, q, pan, dest, drift, hall, dead: false, src: null });
    const r = rng(seed); this.ph = r() * TAU; this.sp = 0.07 + r() * 0.12; this.off = r();
    this.start();
  }
  start() {
    const { E } = this, ctx = E.ctx, b = E.bank.get('pad.' + this.name);
    if (!b) { E.bank.need('pad.' + this.name); return false; }
    const t = ctx.currentTime, s = ctx.createBufferSource(); s.buffer = b; s.loop = true; s.playbackRate.value = this.f / PADF[this.name];
    let n = s; this.nodes = [s];
    if (this.lp) { const f = this.F = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = this.lp; f.Q.value = this.q; n.connect(f); n = f; this.nodes.push(f); }
    if (this.hp) { const f = this.H = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = this.hp; f.Q.value = 0.5; n.connect(f); n = f; this.nodes.push(f); }
    const A = this.A = ctx.createGain(); A.gain.value = 0; n.connect(A); n = A; this.nodes.push(A);
    const D = this.D = ctx.createGain(); n.connect(D); n = D; this.nodes.push(D);
    if (this.pan) { const p = this.P = ctx.createStereoPanner(); p.pan.value = this.pan; n.connect(p); n = p; this.nodes.push(p); }
    n.connect(this.dest);
    if (this.hall) { const h = ctx.createGain(); h.gain.value = this.hall; n.connect(h); h.connect(E.hallIn); this.nodes.push(h); }
    s.start(t, this.off * b.duration); this.src = s;
    A.gain.setValueAtTime(0, t); if (this.g > 0) A.gain.setTargetAtTime(this.g, t, Math.max(0.01, this.atk / 3));
    return true;
  }
  set(g, tc = 0.5) { if (this.dead) return this; this.g = g; if (!this.src) return this; const p = this.A.gain, t = this.E.ctx.currentTime; this.E.hold(p, t); p.setTargetAtTime(g, t, Math.max(0.005, tc)); return this; }
  ramp(g, sec, at = 0) { if (this.dead) return this; this.g = g; if (!this.src) return this; const p = this.A.gain, t = Math.max(at, this.E.ctx.currentTime); this.E.hold(p, t); p.linearRampToValueAtTime(g, t + sec); return this; }
  freq(f, tc = 0.3) { this.f = f; if (this.src) this.src.playbackRate.setTargetAtTime(f / PADF[this.name], this.E.ctx.currentTime, tc); return this; }
  cut(f, tc = 0.4) { this.lp = f; if (this.F) this.F.frequency.setTargetAtTime(f, this.E.ctx.currentTime, tc); return this; }
  panTo(x, tc = 0.5) { if (this.P) this.P.pan.setTargetAtTime(clamp(x, -1, 1), this.E.ctx.currentTime, tc); return this; }
  breathe(t) {
    if (this.dead) return;
    if (!this.src) { this.start(); return; }
    if (this.drift) this.D.gain.setTargetAtTime(1 + this.drift * (0.65 * Math.sin(t * this.sp * TAU + this.ph) + 0.35 * Math.sin(t * this.sp * 2.71 * TAU + this.ph * 2)), t, 0.3);
  }
  kill(at = this.E.ctx.currentTime, rel = 0.4) {
    if (this.dead) return; this.dead = true; if (!this.src) return;
    try {
      const p = this.A.gain; this.E.hold(p, at); p.setTargetAtTime(0, at, Math.max(0.01, rel / 4)); this.src.stop(at + rel * 1.8 + 0.05);
      const ns = this.nodes; this.src.onended = () => { for (const n of ns) { try { n.disconnect(); } catch (e) { /* ignore */ } } };
    } catch (e) { /* ignore */ }
  }
}

// ---------------------------------------------------------------- scene bed
class Bed {
  constructor(E, id, spec, beat, fadeIn, n) {
    const ctx = E.ctx; Object.assign(this, { E, id, spec, n, beat: -1, voices: {}, list: [], r: rng(seedOf(id)), seedN: 1 });
    this.out = ctx.createGain(); this.out.gain.value = 0; this.out.connect(E.bedBus);
    this.wet = ctx.createGain(); this.wet.gain.value = spec.wet ?? 0.35; this.out.connect(this.wet); this.wet.connect(E.hallIn);
    const t = ctx.currentTime, lvl = spec.level ?? 1; this.level = lvl;
    this.out.gain.setValueAtTime(0, t); this.out.gain.linearRampToValueAtTime(lvl, t + Math.max(0.05, fadeIn));
    this.t0 = t; this.next = t + 0.15; this.bt = t; this.br = 0;
    try { spec.init && spec.init(this); } catch (e) { E.err && E.err(e); }
    this.to(beat, true);
  }
  rnd(a = 0, b = 1) { return a + (b - a) * this.r(); }
  pad(key, name, f, o = {}) {
    if (key && this.voices[key]) this.voices[key].kill(this.E.now, o.rel ?? 1.2);
    const v = new Voice(this.E, name, f, { dest: this.out, seed: seedOf(this.id) + this.seedN++ * 7, ...o });
    this.list.push(v); if (key) this.voices[key] = v; return v;
  }
  chord(key, name, ratios, { oct = 1, g = 0.08, atk = 2.5, rel = 2.5, lp = 0, spread = 0.5, bass = 0, drift = 0.18 } = {}) {
    const old = this.voices[key + '#'] || [];
    for (const v of old) v.kill(this.E.now, rel);
    const vs = ratios.map((r, i) => {
      const pan = ratios.length > 1 ? (i / (ratios.length - 1) * 2 - 1) * spread : 0;
      const v = new Voice(this.E, name, hz(r, oct), { dest: this.out, g: g / Math.sqrt(ratios.length), atk, lp, pan, drift, seed: seedOf(this.id) + this.seedN++ * 7 });
      this.list.push(v); return v;
    });
    if (bass) { const v = new Voice(this.E, 'warm', hz(ratios[0], 0.5), { dest: this.out, g: bass, atk, lp: 900, drift: 0.08, seed: this.seedN++ }); this.list.push(v); vs.push(v); }
    this.voices[key + '#'] = vs; return vs;
  }
  note(inst, f, when, o = {}) { return this.E.note(inst, f, when, { dest: this.out, ...o }); }
  hit(name, when, o = {}) { return this.E.hit(name, when, { dest: this.out, hall: 0, room: 0, ...o }); }
  to(beat, initial = false) {
    if (beat === this.beat) return;
    const fwd = !initial && beat > this.beat; this.beat = beat; this.bt = this.E.now;
    try { this.spec.to && this.spec.to(this, beat, fwd, initial); } catch (e) { this.E.err && this.E.err(e); }
  }
  get last() { return this.beat >= this.n - 1; }
  tick(now) {
    if (now - this.br > 0.15) { this.br = now; for (const v of this.list) v.breathe(now); this.list = this.list.filter((v) => !v.dead); }
    if (!this.spec.step) return;
    if (this.next < now - 0.2) this.next = now;
    let guard = 0;
    while (this.next < now + 0.3 && guard++ < 64) {
      let dt = 0.25;
      try { dt = this.spec.step(this, this.next, this.next - this.bt); } catch (e) { this.E.err && this.E.err(e); }
      this.next += dt > 0.02 ? dt : 0.25;
    }
  }
  stop(fade) {
    const t = this.E.now; this.E.hold(this.out.gain, t); this.out.gain.linearRampToValueAtTime(0, t + Math.max(0.05, fade));
    for (const v of this.list) v.kill(t + fade, 0.3);
    this.end = t + fade + 3; this.spec = { ...this.spec, step: null };
  }
  free() { try { this.out.disconnect(); this.wet.disconnect(); } catch (e) { /* ignore */ } }
}

// ---------------------------------------------------------------- the score, scene by scene
const pick = (b, arr) => arr[Math.floor(b.r() * arr.length) % arr.length];
const BEDS = {
  title: { level: 1, wet: 0.5,
    init(b) { b.pad('air', 'air', hz(1, 2), { g: 0.09, atk: 4, lp: 5200 }); b.pad('low', 'warm', hz(1, 0.5), { g: 0.1, atk: 4, lp: 700 }); },
    to(b, beat, fwd, init) { b.chord('s', 'strings', [CH.Isus, CH.IVadd9, CH.I, CH.vi][beat % 4], { g: 0.11 + 0.02 * beat, atk: init ? 5 : 3, lp: 3200 }); if (fwd || beat > 0) b.hit('shimmer', b.E.now + 0.25, { gain: 0.35, hall: 0.4 }); },
    step(b, t) { b.note('glass', hz(pick(b, PENTA), pick(b, [4, 8])), t, { g: 0.22, pan: b.rnd(-0.6, 0.6), hall: 0.5 }); return b.rnd(3.2, 5.2); } },
  journey: { level: 1, wet: 0.35,
    init(b) { b.pad('wind', 'wind', 1, { g: 0.07, lp: 900, drift: 0.4 }); b.i = 0; },
    to(b, beat, fwd, init) { b.ch = [CH.I, CH.vi, CH.IV, CH.V, CH.I, CH.IV][beat % 6]; b.chord('w', 'warm', b.ch, { oct: 2, g: 0.13, atk: init ? 3 : 1.6, rel: 2, lp: 2400, bass: 0.07 }); if (fwd) b.hit('rise', b.E.now, { gain: 0.25 }); },
    step(b, t) { const pat = [0, 1, 2, 1, 0, 2, 1, 2], k = b.i++ % 8, ch = b.ch || CH.I; b.note('mallet', hz(ch[pat[k]], k % 4 === 0 ? 2 : 4), t, { g: k % 4 === 0 ? 0.42 : 0.28, pan: (k % 2 ? 0.25 : -0.25), hall: 0.2 }); return 0.3125; } },
  pivot: { level: 1, wet: 0.55,
    init(b) { b.pad('air', 'air', hz(1, 2), { g: 0.06, lp: 4200 }); b.pad('g', 'glass', hz(3 / 2, 4), { g: 0.025, lp: 6000, drift: 0.3 }); },
    to(b, beat, fwd, init) { b.chord('s', 'strings', [CH.vi, CH.IV][beat % 2], { g: 0.09 + 0.03 * beat, atk: init ? 3 : 2, lp: 2000 + 1500 * beat }); if (fwd) b.hit('riser', b.E.now, { gain: 0.35 }); },
    step(b, t) { b.note('glass', hz(pick(b, PENTA), pick(b, [4, 8])), t, { g: 0.14, pan: b.rnd(-0.8, 0.8), hall: 0.55 }); return b.rnd(0.9, 2.2); } },
  book: { level: 1, wet: 0.4,
    init(b) { b.pad('paper', 'pink', 1, { g: 0.018, lp: 2600, hp: 600, drift: 0.5 }); b.m = 2; b.pp = 0; },
    to(b, beat, fwd, init) { b.chord('w', 'warm', [CH.I, CH.IV, CH.vi, CH.I][beat % 4], { oct: 2, g: 0.13, atk: init ? 3 : 2, lp: 2000, bass: 0.06 }); if (fwd) b.hit('page', b.E.now, { gain: 0.5 }); },
    step(b, t) { b.m = clamp(b.m + pick(b, [-1, 1, 1, -2, 2, 0]), 0, 7); const f = hz(PENTA[b.m % 5], b.m >= 5 ? 8 : 4); b.note('glass', f, t, { g: 0.2, pan: b.rnd(-0.4, 0.4), hall: 0.4 }); if (++b.pp % 5 === 0) b.hit('paper', t + 0.3, { gain: 0.12 }); return pick(b, [1.1, 1.3, 1.6, 2.2]); } },
  hackathon: { level: 1, wet: 0.35,
    init(b) { b.pad('ten', 'glass', hz(1, 4), { g: 0.02, lp: 6000, drift: 0.3 }); b.pad('low', 'warm', hz(1, 0.5), { g: 0.12, lp: 500 }); },
    to(b, beat, fwd, init) {
      if (b.beat >= 2) {
        b.voices.ten.kill(b.E.now, 0.6); b.voices.low.set(0.16, 0.4);
        b.chord('s', 'strings', CH.Iadd9, { g: 0.16, atk: 0.6, rel: 0.8, lp: 6000, bass: 0.1 });
        b.chord('c', 'choir', CH.I, { oct: 1, g: 0.08, atk: 1.2, lp: 4000 });
        b.hit('win', b.E.now + 0.04, { gain: 0.7, hall: 0.35 }); b.hit('sub', b.E.now, { gain: 0.35 });
      } else {
        if (!b.voices.ten || b.voices.ten.dead) b.pad('ten', 'glass', hz(1, 4), { g: 0.02, lp: 6000, drift: 0.3 });
        b.chord('c', 'choir', [], {}); b.voices.low.set(0.12, 0.8);
        b.chord('s', 'strings', [CH.i, CH.bVI, CH.bVII, CH.tense][beat % 4], { oct: 0.5, g: 0.1 + 0.03 * beat, atk: init ? 3 : 1.5, lp: 1400 + 600 * beat });
        b.voices.ten && b.voices.ten.set(0.02 + 0.025 * beat, 1.2).freq(hz(beat % 2 ? 16 / 15 : 1, 4) * (1 + 0.004 * beat), 0.8);
        if (fwd) b.hit('crystal', b.E.now, { gain: 0.25 + 0.1 * beat });
      } },
    step(b, t, since) { if (b.beat >= 2) { if (since > 0.3) b.note('bell', hz(pick(b, PENTA), 8), t, { g: 0.12, pan: b.rnd(-0.7, 0.7), hall: 0.5 }); return b.rnd(0.7, 1.4); }
      b.hit('tick', t, { gain: 0.16 + 0.05 * b.beat, pan: b.rnd(-0.3, 0.3) }); if (b.r() < 0.12 + 0.1 * b.beat) b.hit('glass', t + 0.08, { gain: 0.08, pan: b.rnd(-0.8, 0.8) }); return 0.6 / (1 + 0.5 * b.beat); } },
  research: { level: 1, wet: 0.3,
    init(b) { b.i = 0; },
    to(b, beat, fwd, init) { b.ch = [CH.I, CH.ii, CH.iii, CH.IV, CH.V, CH.vi][beat % 6]; b.chord('w', 'warm', b.ch, { oct: 2, g: 0.12, atk: init ? 2.5 : 1.2, lp: 2200, bass: 0.07 }); if (fwd) b.hit('rise', b.E.now, { gain: 0.35 }); },
    step(b, t) { const iv = 0.42 / (1 + 0.45 * b.beat), k = b.i++; b.hit('tick', t, { gain: k % 4 === 0 ? 0.24 : 0.13, pan: k % 2 ? 0.2 : -0.2 });
      if (k % 2 === 0) { const ch = b.ch || CH.I; b.note('mallet', hz(ch[(k >> 1) % ch.length], k % 8 < 4 ? 2 : 4), t, { g: 0.22 }); } return iv; } },
  roadmap: { level: 1, wet: 0.4,
    init(b) { b.pad('wind', 'wind', 1, { g: 0.06, lp: 1200, drift: 0.5 }); b.i = 0; },
    to(b, beat, fwd, init) { b.ch = [CH.I, CH.V, CH.vi, CH.IV, CH.I, CH.V][beat % 6]; b.chord('s', 'strings', b.ch, { oct: beat >= 3 ? 2 : 1, g: 0.08 + 0.015 * beat, atk: init ? 3 : 1.6, lp: 2500 + 500 * beat, bass: 0.08 });
      b.voices.wind.set(0.05 + 0.01 * beat, 1).cut(1000 + 400 * beat); if (fwd) b.hit('rise', b.E.now, { gain: 0.4 }); },
    step(b, t) { const ch = b.ch || CH.I; b.note('pluck', hz(ch[b.i++ % ch.length], 2), t, { g: 0.16, pan: b.i % 2 ? 0.3 : -0.3 }); return 0.75; } },
  vision: { level: 1, wet: 0.5,
    init(b) { b.hb = 0; b.pad('low', 'warm', hz(1, 0.5), { g: 0.1, lp: 700 }); },
    to(b, beat, fwd, init) {
      if (b.last) { b.chord('s', 'strings', CH.Iadd9, { oct: 1, g: 0.2, atk: 2.5, lp: 6000, bass: 0.12 }); b.chord('c', 'choir', [1, 5 / 4, 3 / 2, 2], { oct: 1, g: 0.12, atk: 3, lp: 4200 });
        b.hit('bell', b.E.now + 0.3, { gain: 0.5, hall: 0.5, v: 0 }); b.hit('shimmer', b.E.now + 0.6, { gain: 0.45, hall: 0.6 }); }
      else { b.chord('s', 'strings', [CH.Isus, CH.IV, CH.vi][beat % 3], { g: 0.08 + 0.04 * beat, atk: init ? 4 : 2.5, lp: 2600 + 1200 * beat }); b.chord('c', 'choir', beat >= 1 ? CH.I : [], { g: 0.05 + 0.02 * beat, atk: 3, lp: 3000 }); } },
    step(b, t) { if (b.beat === 0 || (!b.last && b.beat < 2)) { b.hit('heartbeat', t, { gain: b.beat === 0 ? 0.45 : 0.25 }); return 1.15; } return 1.5; } },
};

// ---------------------------------------------------------------- transitions
function transitionSound(E, name, dur, voices) {
  const t = E.now, d = Math.max(0.4, dur || 1), tr = { dest: E.trBus };
  const temp = (pad, f, o, peakAt, peakG, cut) => {
    const v = new Voice(E, pad, f, { dest: E.trBus, g: 0, atk: 0.01, drift: 0.2, ...o }); voices.push(v);
    if (!v.src) return v;
    const p = v.A.gain; p.setValueAtTime(0, t); p.linearRampToValueAtTime(peakG, t + d * peakAt); p.linearRampToValueAtTime(0, t + d);
    if (cut && v.F) { const fp = v.F.frequency; fp.setValueAtTime(cut[0], t); fp.linearRampToValueAtTime(cut[1], t + d * peakAt); fp.linearRampToValueAtTime(cut[2], t + d); }
    v.src.stop(t + d + 0.1); v.dead = true; return v;
  };
  switch (name) {
    case 'fade': E.hit('air', t, { gain: 0.1, lp: 1500, ...tr }); break;
    case 'dip': temp('warm', hz(1, 0.25), { lp: 400 }, 0.5, 0.35, [200, 500, 200]); E.hit('sub', t + d * 0.25, { gain: 0.4, ...tr }); break;
    case 'match': E.hit('air', t, { gain: 0.14, lp: 1800, ...tr }); E.hit('chime', t + d * 0.5, { gain: 0.16, ...tr, hall: 0.4 }); break;
    case 'wipe': E.hit('whoosh', t + d * 0.15, { gain: 0.32, ...tr, hall: 0.1 }); break;
    case 'mist': temp('wind', 1, { lp: 700, q: 0.7 }, 0.5, 0.35, [400, 1600, 500]); break;
    case 'tilt': E.hit('air', t, { gain: 0.18, lp: 1200, ...tr }); E.hit('whoosh', t + d * 0.25, { gain: 0.18, ...tr }); break;
    case 'dissolve': E.hit('air', t, { gain: 0.1, lp: 1200, ...tr }); break;
    case 'blackout': temp('warm', hz(1, 0.25), { lp: 300 }, 0.35, 0.22, [180, 320, 120]); E.hit('sub', t + d * 0.5, { gain: 0.3, ...tr }); break;
    case 'portal': E.hit('whoosh', t, { gain: 0.5, ...tr, hall: 0.2 }); E.hit('sub', t + d * 0.2, { gain: 0.35, ...tr }); E.hit('rise', t + d * 0.5, { gain: 0.25, ...tr, hall: 0.3 }); break;
    case 'cloud': temp('wind', 1, { lp: 600, q: 0.8 }, 0.5, 0.5, [400, 2400, 600]); E.hit('air', t + d * 0.2, { gain: 0.25, ...tr }); break;
    case 'thread': E.hit('riser', t, { gain: 0.45, ...tr, hall: 0.35 }); for (let i = 0; i < 4; i++) E.hit('spark', t + d * (0.25 + i * 0.15), { gain: 0.18, pan: (i % 2 ? 0.4 : -0.4), ...tr }); E.hit('chime', t + d * 0.85, { gain: 0.25, ...tr, hall: 0.4 }); break;
    case 'shatter': E.hit('crystal', t + 0.02, { gain: 0.55, ...tr, hall: 0.3 }); E.hit('thud', t, { gain: 0.45, ...tr }); E.hit('glass', t + d * 0.35, { gain: 0.2, pan: -0.5, ...tr }); E.hit('glass', t + d * 0.55, { gain: 0.16, pan: 0.6, ...tr }); break;
    case 'page': E.hit('page', t, { gain: 0.6, ...tr, room: 0.3 }); E.hit('paper', t + d * 0.3, { gain: 0.3, ...tr }); break;
    case 'dawn': { const vs = CH.Iadd9.map((r, i) => temp('strings', hz(r, 1), { lp: 4000, pan: (i - 1.5) * 0.3 }, 0.65, 0.12)); temp('choir', hz(1, 2), { lp: 3500 }, 0.7, 0.06); E.hit('bell', t + d * 0.6, { gain: 0.35, ...tr, hall: 0.5 }); E.hit('shimmer', t + d * 0.5, { gain: 0.3, ...tr, hall: 0.5 }); void vs; break; }
    case 'peel': E.hit('page', t, { gain: 0.55, ...tr, room: 0.3 }); E.hit('paper', t + d * 0.45, { gain: 0.35, pan: -0.3, ...tr }); E.hit('air', t + d * 0.2, { gain: 0.15, ...tr }); break;
    case 'flare': E.hit('rise', t, { gain: 0.3, ...tr, hall: 0.3 }); E.hit('shimmer', t + d * 0.4, { gain: 0.4, ...tr, hall: 0.5 }); E.hit('bell', t + d * 0.5, { gain: 0.22, ...tr, hall: 0.5 }); break;
    case 'iris': for (let i = 0; i < 3; i++) E.hit('tick', t + i * 0.07, { gain: 0.3, pan: (i - 1) * 0.3, ...tr }); E.hit('thud', t + d * 0.48, { gain: 0.35, ...tr }); E.hit('click', t + d * 0.55, { gain: 0.3, ...tr }); break;
    case 'wash': temp('pink', 1, { lp: 900, q: 0.7 }, 0.45, 0.4, [500, 2600, 400]); E.hit('whoosh', t + d * 0.1, { gain: 0.3, ...tr, hall: 0.2 }); E.hit('air', t + d * 0.5, { gain: 0.2, ...tr }); break;
    default: E.hit('air', t, { gain: 0.12, ...tr });
  }
}

// ---------------------------------------------------------------- params: continuous scene-driven layers
const PARAMS = {
  wind: { make: (E, out) => ({ a: new Voice(E, 'wind', 1, { dest: out, g: 0, lp: 600, drift: 0.5 }), b: new Voice(E, 'pink', 1.2, { dest: out, g: 0, lp: 1400, hp: 400, pan: 0.3, drift: 0.6 }) }),
    set: (v, x, t) => { const w = 0.75 + 0.25 * Math.sin(t * 0.9) * Math.sin(t * 0.37 + 1); v.a.set(0.32 * x * w, 0.3).cut(300 + 1000 * x * w); v.b.set(0.12 * x * x * w, 0.3).cut(800 + 2400 * x * w); } },
  tension: { make: (E, out) => ({ a: new Voice(E, 'glass', hz(1, 4), { dest: out, g: 0, lp: 3000, drift: 0.3 }), b: new Voice(E, 'glass', hz(16 / 15, 4), { dest: out, g: 0, lp: 3000, drift: 0.3 }) }),
    set: (v, x) => { v.a.set(0.06 * x * x, 0.25).cut(900 + 3000 * x); v.b.set(0.045 * x * x * x, 0.3).cut(900 + 3000 * x); } },
  swell: { make: (E, out) => ({ a: new Voice(E, 'strings', hz(1, 1), { dest: out, g: 0, lp: 2000 }), b: new Voice(E, 'strings', hz(3 / 2, 1), { dest: out, g: 0, lp: 2000, pan: 0.3 }) }),
    set: (v, x) => { v.a.set(0.12 * x, 0.4).cut(900 + 3500 * x); v.b.set(0.08 * x, 0.4).cut(900 + 3500 * x); } },
};

// ---------------------------------------------------------------- public API
export function createAudio(opts = {}) {
  const beats = { ...DEFAULT_BEATS, ...(opts.beats || {}) };
  const st = { ctx: opts.context || null, E: null, err: null, muted: false, scene: '', beat: 0, bed: null, old: [], pending: null, clock: 0, lastUpd: 0, tvoices: [], params: {}, offline: !!opts.context };
  const isMobile = typeof window !== 'undefined' && (
    (typeof matchMedia !== 'undefined' && matchMedia('(pointer:coarse)').matches) ||
    /iPhone|iPad|iPod|Android/i.test(navigator.userAgent || '')
  );
  // Build a valid 0.25s 8kHz 8-bit silent WAV Blob to switch iOS AVAudioSession into Playback category
  // so Web Audio plays audibly on iPhone EVEN WHEN the hardware Silent/Ring switch is ON!
  let keepAliveEl = null;
  let silentUrl = '';
  const makeSilentWavUrl = () => {
    if (silentUrl) return silentUrl;
    const n = 2000, buf = new ArrayBuffer(44 + n), dv = new DataView(buf), u8 = new Uint8Array(buf);
    const w = (o, s) => { for (let i = 0; i < s.length; i++) dv.setUint8(o + i, s.charCodeAt(i)); };
    w(0, 'RIFF'); dv.setUint32(4, 36 + n, true); w(8, 'WAVE'); w(12, 'fmt ');
    dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true);
    dv.setUint32(24, 8000, true); dv.setUint32(28, 8000, true); dv.setUint16(32, 1, true); dv.setUint16(34, 8, true);
    w(36, 'data'); dv.setUint32(40, n, true); u8.fill(128, 44);
    silentUrl = URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
    return silentUrl;
  };
  const engagePlaybackSession = () => {
    try {
      if (typeof navigator !== 'undefined' && navigator.audioSession) {
        navigator.audioSession.type = 'playback';
      }
    } catch (e) { /* unsupported */ }
    if (!isMobile || typeof document === 'undefined') return;
    try {
      if (!keepAliveEl) {
        keepAliveEl = document.createElement('audio');
        keepAliveEl.setAttribute('playsinline', '');
        keepAliveEl.setAttribute('webkit-playsinline', '');
        keepAliveEl.loop = true;
        keepAliveEl.preload = 'auto';
        keepAliveEl.src = makeSilentWavUrl();
        keepAliveEl.volume = 0.01;
      }
      if (keepAliveEl.paused && !st.muted) {
        const p = keepAliveEl.play();
        if (p && p.catch) p.catch(() => {});
      }
    } catch (e) { /* ignore */ }
  };

  const bank = opts.bank || createBank();
  const hasRecorded = () => { try { const f = opts.files ? opts.files() : null; return !!(f && Object.keys(f).length); } catch (e) { return false; } };
  // Skip eager 85-buffer procedural FFT/reverb synthesis when recorded MP3 audio is embedded (saves ~55MB RAM & startup stutter on phones!)
  if (opts.syncBank) bank.all();
  else if (!isMobile && !hasRecorded()) bank.start();
  const note = (e) => { if (!st.err) { st.err = e; try { console.warn('audio', e && e.message); } catch (x) { /* ignore */ } } };
  const safe = (fn) => (...a) => { try { return fn(...a); } catch (e) { note(e); return undefined; } };
  const running = () => !!(st.ctx && (st.offline || st.ctx.state === 'running'));
  const ensure = () => {
    if (st.E || !st.ctx) return st.E;
    st.E = createEngine(st.ctx, bank); st.E.err = note;
    st.E.master.gain.value = st.muted ? 0 : 1;
    if (!isMobile && !hasRecorded()) st.E.wire();
    return st.E;
  };
  // ---- recorded music (deck/audio/*.ogg, inlined by build.py). A scene with a loop plays it instead of its synth bed;
  // until the loop is decoded the synth bed plays and then crossfades into it. Only the current scene, its neighbours and
  // the current scene's stingers stay decoded (a 48 s stereo loop is ~18 MB of PCM), so memory stays flat on phones.
  const MUS = { plan: null, buf: {}, busy: {}, order: opts.scenes || Object.keys(opts.beats || {}) };
  const files = () => { try { return opts.files ? opts.files() : null; } catch (e) { return null; } };
  const EMPTY = { loops: {}, stingers: {}, level: 0 };
  const plan = () => { if (MUS.plan) return MUS.plan; const f = files(); if (!f) return EMPTY; return (MUS.plan = musicPlan(f, MUS.order, opts.musicCfg)); };
  // ---- ambience (deck/audio/sfx.json → window.__SFX): one bed per scene that crossfades on EVERY scene change (even when
  // the music is shared), plus real-world one-shots drawn at random intervals and fixed cues on 'scene:beat'.
  const EMPTY_SFX = { scenes: {}, cues: {}, level: { amb: 0, sfx: 0 } };
  const sfx = () => { if (MUS.sfx) return MUS.sfx; const f = files(); if (!f) return EMPTY_SFX; let c = null; try { c = opts.sfx ? opts.sfx() : null; } catch (e) { /* none */ } return (MUS.sfx = sfxPlan(c, f)); };
  const sc = (id) => sfx().scenes[id] || null;
  const ambOf = (id) => (sc(id) || {}).amb || null;
  const want = () => {
    const P = plan(), A = sfx(), i = MUS.order.indexOf(st.scene), ks = new Set();
    for (const j of [i, i + 1, i - 1]) { const id = MUS.order[j]; if (id && P.loops[id]) ks.add(P.loops[id]); if (id && ambOf(id)) ks.add(ambOf(id)); }
    for (const at in P.stingers) if (at.split(':')[0] === st.scene) ks.add(P.stingers[at]);
    for (const k of (sc(st.scene) || { pool: [] }).pool) ks.add(k);
    for (const at in A.cues) if (at.split(':')[0] === st.scene) ks.add(A.cues[at]);
    return ks;
  };
  const bus = (name, lvl) => { const E = st.E; if (!E[name]) { E[name] = E.ctx.createGain(); E[name].gain.value = lvl; E[name].connect(E.master); } return E[name]; };
  const ambBus = () => bus('ambBus', sfx().level.amb), sfxBus = () => bus('sfxBus', sfx().level.sfx);
  const slideNow = () => opts.slideBeat && opts.slideBeat[st.scene] === st.beat;
  const duckAmb = () => { const E = st.E; if (!E || !E.ambBus) return; const g = E.ambBus.gain; E.hold(g, E.now); g.setTargetAtTime(sfx().level.amb * (slideNow() ? 0.5 : 1), E.now, 0.6); };
  const swapAmb = (fade) => {
    const E = st.E, k = ambOf(st.playing); if (!E || (st.amb && st.amb.key === k)) return;
    const old = st.amb; st.amb = null;
    if (old) { E.hold(old.g.gain, E.now); old.g.gain.linearRampToValueAtTime(0, E.now + fade); try { old.src.stop(E.now + fade + 0.1); } catch (e) { /* ignore */ } old.src.onended = () => { try { old.src.disconnect(); old.g.disconnect(); } catch (e) { /* ignore */ } }; }
    const s0 = sc(st.playing); MUS.sfxNext = E.now + (s0 ? nextDelay([3, s0.every[0]]) : 0);
    const b = k && MUS.buf[k]; if (!b) return;
    const t = E.now, src = E.ctx.createBufferSource(), g = E.ctx.createGain();
    src.buffer = b; src.loop = true; src.loopStart = 0; src.loopEnd = Math.min(b.duration, loopEndFor(b.duration));
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(s0 ? s0.ambGain : 1, t + Math.max(0.05, fade));
    src.connect(g); g.connect(ambBus()); src.start(t, Math.random() * b.duration * 0.5); // random start: revisits don't sound identical
    st.amb = { key: k, src, g }; duckAmb();
  };
  const oneShots = (now) => {
    const s0 = sc(st.playing); if (!s0 || !s0.pool.length || now < (MUS.sfxNext || 0)) return; // not gated on quiet: that flag mutes scenes being pre-rendered, not the live one
    if (slideNow() || st.clock < (st.trUntil || 0)) { MUS.sfxNext = now + 2; return; } // the presenter is talking / a cut is running
    const k = pickNext(s0.pool.filter((x) => MUS.buf[x]), MUS.sfxLast); MUS.sfxNext = now + nextDelay(s0.every);
    if (!k) return; MUS.sfxLast = k;
    st.E.play(MUS.buf[k], now, { dest: sfxBus(), g: s0.gain[0] + (s0.gain[1] - s0.gain[0]) * Math.random(), pan: (Math.random() * 2 - 1) * 0.5 });
  };
  const musBus = () => bus('musBus', plan().level);
  const startMusic = (key, fade) => {
    const E = st.E, b = MUS.buf[key]; if (!E || !b) return;
    const ctx = E.ctx, t = ctx.currentTime, src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = b; src.loop = true; src.loopStart = 0; src.loopEnd = Math.min(b.duration, loopEndFor(b.duration));
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + Math.max(0.05, fade));
    src.connect(g); g.connect(musBus()); src.start(t);
    st.mus = { key, src, g };
  };
  const stopMusic = (fade) => {
    const m = st.mus; if (!m) return; st.mus = null;
    const t = st.E.now; st.E.hold(m.g.gain, t); m.g.gain.linearRampToValueAtTime(0, t + Math.max(0.05, fade));
    try { m.src.stop(t + fade + 0.1); } catch (e) { /* ignore */ }
    m.src.onended = () => { try { m.src.disconnect(); m.g.disconnect(); } catch (e) { /* ignore */ } };
  };
  const arrived = (key) => {
    if (st.playing && ambOf(st.playing) === key && !(st.amb && st.amb.key === key)) swapAmb(2.5);
    if (!st.playing || plan().loops[st.playing] !== key || (st.mus && st.mus.key === key)) return;
    if (st.bed) { st.bed.stop(2.5); st.old.push(st.bed); st.bed = null; }
    startMusic(key, 2.5);
  };
  let decodeInFlight = false;
  const load = () => {
    if (!st.E || st.offline) return; const f = files(); if (!f) return;
    const ks = want();
    for (const k of Object.keys(MUS.buf)) if (!ks.has(k) && !(st.mus && st.mus.key === k) && !(st.amb && st.amb.key === k)) delete MUS.buf[k];
    if (decodeInFlight) return;
    // Priority order: current scene's music & ambience first, then cues/SFX, decoded 1 at a time to eliminate CPU spikes!
    const curMus = plan().loops[st.scene], curAmb = ambOf(st.scene);
    const pending = [...ks].filter((k) => !MUS.buf[k] && !MUS.busy[k] && f[k]);
    if (!pending.length) return;
    pending.sort((a, b) => (a === curMus ? -2 : a === curAmb ? -1 : 0) - (b === curMus ? -2 : b === curAmb ? -1 : 0));
    const k = pending[0];
    MUS.busy[k] = 'loading';
    decodeInFlight = true;
    const next = () => {
      decodeInFlight = false;
      if (pending.length > 1) setTimeout(safe(load), isMobile ? 70 : 20);
    };
    const done = (b) => { delete MUS.busy[k]; if (want().has(k)) { MUS.buf[k] = b; arrived(k); } next(); };
    const fail = (e) => { MUS.busy[k] = 'failed'; note(e); next(); };
    try { st.ctx.decodeAudioData(b64ToBuffer(f[k]), done, fail); } catch (e) { fail(e); }
  };
  const startBed = (fade) => {
    st.playing = st.scene; load(); swapAmb(Math.max(2, fade));
    const mk = plan().loops[st.scene];
    if (mk && MUS.buf[mk]) { startMusic(mk, Math.max(2, fade)); return; }
    const k = (opts.beds && opts.beds[st.scene]) || st.scene; // a scene picks a bed with `bed: '<name>'`
    const E = st.E; if (!E || !st.scene || !BEDS[k]) return;
    st.bed = new Bed(E, k, BEDS[k], st.beat, fade, beats[st.scene] || 4);
  };
  const switchScene = () => {
    const E = st.E, p = st.pending && st.pending.to === st.scene && st.clock - st.pending.at < 2 ? st.pending : null, d = p ? p.dur : 0.9;
    st.pending = null;
    if (st.bed) { const old = st.bed; old.stop(Math.max(0.6, d * 0.85)); st.old.push(old); }
    if (st.mus && plan().loops[st.scene] === st.mus.key) { st.bed = null; st.playing = st.scene; load(); swapAmb(Math.max(2, d * 1.2)); return; } // shared bed: keep playing
    stopMusic(Math.max(1.5, d * 1.2));
    st.bed = null; startBed(Math.max(1, d * 1.05));
  };
  const tick = () => {
    const E = st.E; if (!E) return; const now = E.now;
    if (!isMobile && !hasRecorded()) E.wire();
    if (st.playing && (!st.mus || (ambOf(st.playing) && !st.amb)) && now - (MUS.tried || 0) > 0.5) { MUS.tried = now; load(); } // files can arrive after the scene starts
    oneShots(now);
    if (st.bed) st.bed.tick(now);
    st.old = st.old.filter((b) => (now > b.end ? (b.free(), false) : true));
    st.tvoices.length = 0;
    for (const k in st.params) {
      const P = st.params[k], fresh = st.clock - P.at < 0.6;
      P.v += ((fresh ? P.to : 0) - P.v) * (1 - Math.exp(-(st.dt || 0.016) / (fresh ? 0.12 : 0.45)));
      if (P.v > 0.004 && !P.vs && PARAMS[k]) P.vs = PARAMS[k].make(E, E.bedBus);
      if (P.vs) {
        if (now - (P.t || 0) > 0.05) { P.t = now; PARAMS[k].set(P.vs, P.v, now); for (const n in P.vs) P.vs[n].breathe(now); }
        if (P.v < 0.002 && !fresh) { for (const n in P.vs) P.vs[n].kill(now, 0.5); P.vs = null; }
      }
    }
  };
  if (!st.offline && typeof setInterval !== 'undefined') setInterval(safe(() => { if (running() && st.E && performance.now() - st.lastUpd > 300) tick(); }), 200);
  if (st.offline) ensure();

  const api = {
    quiet: false,
    running: () => { try { return running(); } catch (e) { return false; } },
    unlock: safe(() => {
      if (st.offline) return;
      engagePlaybackSession();
      if (!st.ctx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return; st.ctx = new C({ latencyHint: 'interactive' }); }
      ensure();
      try {
        const b = st.ctx.createBuffer(1, 1, 22050);
        const s = st.ctx.createBufferSource();
        s.buffer = b;
        s.connect(st.ctx.destination);
        s.start(0);
      } catch (e) { /* ignore silent unlock buffer error */ }
      if (st.ctx.state !== 'running' && st.ctx.state !== 'closed') {
        const p = st.ctx.resume();
        if (p && p.then) {
          p.then(safe(() => {
            ensure();
            if (st.scene && !st.started) { startBed(0.8); st.started = true; } else load();
          }), () => {});
        }
      } else {
        if (st.scene && !st.started) { startBed(0.8); st.started = true; } else load();
      }
    }),
    mute: safe((on) => {
      st.muted = on === undefined ? !st.muted : !!on;
      if (keepAliveEl) {
        if (st.muted) keepAliveEl.pause();
        else { const p = keepAliveEl.play(); if (p && p.catch) p.catch(() => {}); }
      }
      if (st.E) { const g = st.E.master.gain, t = st.E.now; st.E.hold(g, t); g.setTargetAtTime(st.muted ? 0 : 1, t, 0.08); }
      return st.muted;
    }),
    get muted() { return st.muted; },
    emit: safe((type, d = {}) => {
      if (!running() || !ensure()) return;
      if (type === 'transition') {
        st.pending = { to: d.to, dur: +d.dur || 1, at: st.clock }; st.trUntil = st.clock + (+d.dur || 1);
        transitionSound(st.E, d.name, +d.dur || 1, st.tvoices);   // emit() comes only from navigation: never gated on quiet
      } else if (type === 'beat') {
        if (st.bed && d.scene === st.bed.id && typeof d.beat === 'number') st.bed.to(d.beat);
        const sk = plan().stingers[`${d.scene}:${d.beat}`], sb = sk && MUS.buf[sk];
        if (sb) {
          const E = st.E, t = E.now; E.play(sb, t, { dest: musBus(), g: plan().stingerLevel });
          if (st.mus) { const g = st.mus.g.gain; E.hold(g, t); g.linearRampToValueAtTime(0.45, t + 0.6); g.setValueAtTime(0.45, t + 6); g.linearRampToValueAtTime(1, t + 9); }
        }
        const ck = sfx().cues[`${d.scene}:${d.beat}`], cb = ck && MUS.buf[ck];
        if (cb) { st.E.play(cb, st.E.now, { dest: sfxBus(), g: sfx().level.cue }); MUS.sfxNext = Math.max(MUS.sfxNext || 0, st.E.now + 6); }
      }
      else if (type === 'back') { st.E.hitNow('page', { gain: 0.3, pitch: 0.85, dest: st.E.hitBus }); }
    }),
    hit: safe((name, o = {}) => { if (api.quiet || !running() || !ensure()) return; st.E.hitNow(name, { gain: o.gain ?? 1, pitch: o.pitch ?? 1, pan: o.pan ?? 0 }); }),
    param: safe((name, v) => { if (api.quiet) return; const P = st.params[name] || (st.params[name] = { v: 0, to: 0, at: -9 }); P.to = clamp(+v || 0); P.at = st.clock; }),
    update: safe((dt, { scene = '', beat = 0 } = {}) => {
      st.clock += dt || 0; st.dt = dt || 0.016; st.lastUpd = typeof performance !== 'undefined' ? performance.now() : 0;
      if (scene) st.scene = scene;
      if (!running() || !ensure()) { st.beat = beat; return; }
      if (st.scene && st.playing !== st.scene) { st.beat = beat; if (st.started) switchScene(); else startBed(1.5); st.started = true; }
      else if (beat !== st.beat) { st.beat = beat; st.bed && st.bed.to(beat); duckAmb(); }
      tick();
    }),
    stats: () => ({ state: st.ctx ? st.ctx.state : 'none', running: running(), scene: st.scene, beat: st.beat, bank: bank.stats(), voices: st.bed ? st.bed.list.length : 0, music: st.mus ? st.mus.key : null, amb: st.amb ? st.amb.key : null, sfxLast: MUS.sfxLast || null, decoded: Object.keys(MUS.buf), musicErr: Object.keys(MUS.busy).filter((k) => MUS.busy[k] === 'failed'), busy: { ...MUS.busy }, playing: st.playing, error: st.err ? String(st.err.message || st.err) : null }),
    _: st, _mus: MUS, _want: () => [...want()],
  };
  return api;
}

export const SCENE_BEDS = Object.keys(BEDS);
export const TRANSITION_SOUNDS = ['fade', 'dip', 'portal', 'cloud', 'thread', 'shatter', 'page', 'dawn', 'peel', 'flare', 'iris', 'wash', 'blackout', 'match', 'wipe', 'mist', 'tilt', 'dissolve'];
