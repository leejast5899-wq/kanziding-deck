// Judge an audio report (tools/audio-check.py) against deck.json "audio". Usage: node tools/audio-budget.mjs <report.json>
// Three things the ear caught in the showcase, now caught by a test:
//   1. a file that is nearly silent (ambience converted at the wrong bit depth: -58 LUFS instead of -20)
//   2. one scene much louder than the rest of the film (lantern release: stinger + whoosh peaking together, +3 LU)
//   3. ambience that is not under the music by the intended margin (too loud masks the music; too quiet is missing)
//   4. a cue / stinger that does not play when the presenter reaches its beat (they were muted during background warm-up)
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const AUDIO_DEFAULTS = { minFileLUFS: -40, maxFilePeak: -0.5, maxSceneOverLU: 2, ambUnder: [12, 22] };
const dB = (g) => 20 * Math.log10(Math.max(g, 1e-6));
const median = (a) => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

export function evaluateAudio(rep, budget = {}) {
  const B = { ...AUDIO_DEFAULTS, ...budget }, E = [];
  for (const [k, f] of Object.entries(rep.files || {})) {
    if (f.lufs < B.minFileLUFS) E.push(`${k}: ${f.lufs.toFixed(1)} LUFS — nearly silent (min ${B.minFileLUFS}); re-export the file`);
    if (f.peak > B.maxFilePeak) E.push(`${k}: peak ${f.peak.toFixed(1)} dBFS — above ${B.maxFilePeak}; lower the file`);
  }
  const sc = (rep.scenes || []).filter((s) => Number.isFinite(s.stMax));
  if (sc.length >= 3) {
    const m = median(sc.map((s) => s.stMax));
    for (const s of sc) if (s.stMax > m + B.maxSceneOverLU) E.push(`${s.id}: ${(s.stMax - m).toFixed(1)} LU louder than the film (short-term max ${s.stMax.toFixed(1)} vs median ${m.toFixed(1)}); lower its stinger / cue / one-shots`);
  }
  const mix = rep.mix || {}, F = rep.files || {};
  for (const b of rep.beds || []) {
    const mu = F[b.music], am = F[b.amb]; if (!mu || !am) continue;
    const under = (mu.lufs + dB(mix.music ?? 0.8)) - (am.lufs + dB(mix.amb ?? 0.15) + dB(b.ambGain ?? 1));
    if (under < B.ambUnder[0] || under > B.ambUnder[1]) E.push(`${b.amb}: ${under.toFixed(1)} dB under the music in ${b.scene} (want ${B.ambUnder[0]}–${B.ambUnder[1]}); adjust sfx.json scenes.<id>.ambGain (or level.amb for all)`);
  }
  for (const c of rep.cues || []) if (!c.played) E.push(`${c.at}: ${c.key} did not play when the presenter reached that beat (is it gated on audio.quiet? that flag is for scenes pre-rendering, not for navigation)`);
  return E;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const rep = JSON.parse(readFileSync(process.argv[2], 'utf8'));
  const budget = (JSON.parse(readFileSync('deck/deck.json', 'utf8')).audio) || {};
  for (const s of rep.scenes || []) console.log(`  ${s.id.padEnd(12)} short-term max ${s.stMax.toFixed(1)} LUFS`);
  const errs = evaluateAudio(rep, budget);
  if (errs.length) { console.error('\naudio FAIL\n' + errs.join('\n')); process.exit(1); }
  console.log(`\naudio ok: ${Object.keys(rep.files || {}).length} files, ${(rep.scenes || []).length} scenes within ${budget.maxSceneOverLU ?? AUDIO_DEFAULTS.maxSceneOverLU} LU`);
}
