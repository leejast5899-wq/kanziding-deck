// Recorded music: which inlined file plays where. Pure (no Web Audio) so it can be unit-tested.
// files: { key: base64 } from window.__AUDIO (build.py inlines deck/audio/*.ogg); scenes: scene ids;
// cfg: deck.json "music" → { level, stingerLevel, loops: { scene: fileKey }, stingers: { fileKey: 'scene:beat' }, exclude: [fileKey] }.
export function musicPlan(files, scenes, cfg) {
  const f = files || {}, c = cfg || {}, loops = {}, stingers = {};
  // cfg.loops: { scene: fileKey } — adjacent scenes can share one bed; it keeps playing across them without restarting
  for (const id of scenes || []) { const k = (c.loops && c.loops[id]) || id; if (f[k]) loops[id] = k; }
  for (const [key, at] of Object.entries(c.stingers || {})) if (f[key]) stingers[at] = key;
  return { loops, stingers, level: c.level ?? 0.8, stingerLevel: c.stingerLevel ?? 0.63 };   // stingers swell: -4 dB
}

export function b64ToBuffer(b64) {
  const s = atob(b64), u = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
  return u.buffer;
}

// Loops are cut to whole seconds (48 s, 90 s); Opus adds a few ms of padding at the end. Loop on the cut, not the padding.
export function loopEndFor(duration) {
  const w = Math.round(duration);
  return Math.abs(duration - w) < 0.05 ? w : duration;
}
