// Judge a whole-film performance report (tools/perf.py --out …json) against the budget in deck/deck.json "perf".
// Usage: node tools/perf-budget.mjs <report.json> [profile]      (exit 1 when over budget)
// Budget per profile (ms / %):
//   jankPct            dropped frames: interval > 1.5 × the measured display interval (60 Hz, 120 Hz, Remote Desktop alike)
//   worstInterval      the longest gap between two frames during playback (a visible freeze)
//   costP50            median frame cost = max(CPU, GPU) — medians, because GPU timers can include display waits
//   sceneCostP50 / sceneJankPct   the same per scene
//   transitionCostP50 / transitionJankPct   the same for cuts, which draw two scenes at once
//   playbackLongTaskMs main-thread stalls after playback starts (loading-time stalls are behind the title card)
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export function evaluate(rep, b) {
  const f = [], fr = rep.frames || {}, o = rep.overall || {};
  // on some local displays the GPU timer spans the wait for the display (cost ≈ the frame interval): not a measurement
  const costOk = !(fr.interval_median && Math.abs(o.cost_p50 - fr.interval_median) < fr.interval_median * 0.15);
  if (fr.jank_pct > b.jankPct) f.push(`${fr.jank_pct}% dropped frames > ${b.jankPct}%`);
  if (fr.worst_interval > b.worstInterval) f.push(`freeze: worst frame interval ${fr.worst_interval} ms > ${b.worstInterval} ms`);
  if (costOk && o.cost_p50 > b.costP50) f.push(`median frame cost ${o.cost_p50} ms > ${b.costP50} ms`);
  for (const [k, v] of Object.entries(rep.scenes || {})) {
    if (v.n < 30) continue;
    const tr = k === 'transitions', jl = tr ? b.transitionJankPct ?? b.sceneJankPct : b.sceneJankPct, cl = tr ? b.transitionCostP50 ?? b.sceneCostP50 : b.sceneCostP50;
    if (v.jank_pct > jl) f.push(`scene ${k}: ${v.jank_pct}% dropped frames > ${jl}%`);
    if (costOk && v.cost_p50 > cl) f.push(`scene ${k}: median cost ${v.cost_p50} ms > ${cl} ms`);
  }
  const lt = rep.longtasks_playback || { max: 0 };
  if (lt.max > b.playbackLongTaskMs) f.push(`main-thread stall during playback ${lt.max} ms > ${b.playbackLongTaskMs} ms`);
  const r = { pass: f.length === 0, failures: f }; if (!costOk) r.note = 'cost not judged: GPU timers include the display wait'; return r;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const [file, prof] = process.argv.slice(2);
  const rep = JSON.parse(readFileSync(file, 'utf8')), profile = prof || rep.profile || 'gpu';
  const budget = JSON.parse(readFileSync(new URL('../deck/deck.json', import.meta.url), 'utf8')).perf?.[profile];
  if (!budget) { console.error(`no "perf.${profile}" budget in deck/deck.json`); process.exit(1); }
  const fr = rep.frames || {}, o = rep.overall || {}, r = evaluate(rep, budget);
  console.log(`${profile} (${rep.gpu || '?'}): ${fr.n} frames @ ${fr.interval_median} ms · dropped ${fr.jank_pct}% · worst gap ${fr.worst_interval} ms · cost p50 ${o.cost_p50} / p95 ${o.cost_p95} ms · playback stalls max ${rep.longtasks_playback?.max ?? 0} ms`);
  if (r.note) console.log('note: ' + r.note);
  if (r.pass) console.log('perf budget: PASS'); else { console.error('perf budget: FAIL\n  ' + r.failures.join('\n  ')); process.exit(1); }
}
