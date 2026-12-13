// Ambience beds and real-world one-shots (birds, water, a train whistle). Pure helpers so they can be unit-tested.
// cfg is deck/audio/sfx.json (inlined by build.py as window.__SFX):
//   { level: { amb, sfx, cue }, scenes: { id: { amb, ambGain, pool: [key], every: [min, max] s, gain: [min, max] } }, cues: { 'scene:beat': key } }
// files: { key: base64 } — an entry whose file is missing is dropped, so a half-finished sound set still plays.
export function sfxPlan(cfg, files) {
  const c = cfg || {}, f = files || {}, scenes = {}, cues = {};
  for (const [id, s] of Object.entries(c.scenes || {})) {
    scenes[id] = {
      amb: s.amb && f[s.amb] ? s.amb : null,
      pool: (s.pool || []).filter((k) => f[k]),
      every: s.every || [8, 20],
      gain: s.gain || [0.5, 0.9],
      ambGain: s.ambGain ?? 1,   // trims one ambience file that came out quieter/louder than the rest
    };
  }
  for (const [at, k] of Object.entries(c.cues || {})) if (f[k]) cues[at] = k;
  return { scenes, cues, level: { amb: c.level?.amb ?? 0.15, sfx: c.level?.sfx ?? 0.42, cue: c.level?.cue ?? 0.6 } };   // the levels the showcase settled on by ear
}

// pick a one-shot from the pool, never the same one twice in a row when there is a choice
export function pickNext(pool, last, rnd = Math.random) {
  if (!pool.length) return null;
  const cand = pool.length > 1 ? pool.filter((k) => k !== last) : pool;
  return cand[Math.min(cand.length - 1, Math.floor(rnd() * cand.length))];
}

export const nextDelay = ([a, b], rnd = Math.random) => a + (b - a) * rnd();
