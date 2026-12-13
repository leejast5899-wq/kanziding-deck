// Story-rule linter for deck/script.js. Usage: node tools/lint-deck.mjs  (exit 1 on any violation)
import { pathToFileURL, fileURLToPath } from 'node:url';

const CJK = /[⺀-鿿豈-﫿＀-￯　-〿]/;
// CJK characters and full-width punctuation count 1 each; a run of latin letters/digits/symbols counts 1; spaces 0.
export function countUnits(str) {
  let n = 0, inRun = false;
  for (const ch of str) {
    if (CJK.test(ch)) { n++; inRun = false; }
    else if (/\s/.test(ch)) inRun = false;
    else if (!inRun) { n++; inRun = true; }
  }
  return n;
}

export function lintScene(s, facts) {
  const E = [], id = s.id || '?', B = s.beats || [], n = B.length, story = B.filter((b) => !b.phone).length;
  if (story < 2 || story > 4) E.push(`${id}: needs 2–4 story beats (has ${story})`);
  B.forEach((b, i) => { if (b.phone && i !== n - 1) E.push(`${id}: the phone (slide) beat must be last`); });
  if (s.slide) {
    if (!B.length || !B[n - 1].phone) E.push(`${id}: slide given but no phone beat`);
    if (countUnits(s.slide.title || '') > 20) E.push(`${id}: slide title > 20 字`);   // room for English originals, e.g. 上下文（Context）
    const P = s.slide.points || []; if (P.length < 2 || P.length > 4) E.push(`${id}: slide needs 2–4 points`);
    P.forEach((q, i) => { if (countUnits(q) > 22) E.push(`${id}: slide point ${i} is ${countUnits(q)} > 22 字`); });
    for (const [v, r] of Object.entries(s.slide.refs || {})) if (!Array.isArray(r) || !/^https:\/\//.test(r[0] || '') || !r[1]) E.push(`${id}: ref ${v} needs [https url, title]`);
  }
  if (!s.enterWith) E.push(`${id}: missing enterWith`);
  if (typeof s.heroBeat !== 'number' || s.heroBeat < 0 || s.heroBeat >= n) E.push(`${id}: heroBeat must index a beat`);
  B.forEach((b, i) => {
    if (b.phone) { if (b.dur < 8 || b.dur > 14) E.push(`${id}: phone beat must be 8–14 s (is ${b.dur})`); }
    else if (i === s.heroBeat) { if (b.dur < 9 || b.dur > 14) E.push(`${id}: hero beat ${i} must be 9–14 s (is ${b.dur})`); }
    else if (b.dur < 4 || b.dur > 7) E.push(`${id}: beat ${i} must be 4–7 s (is ${b.dur})`);
  });
  if (n && !((B[0].delay ?? 0) >= 1 && (B[0].delay ?? 0) <= 3)) E.push(`${id}: first beat delay must be 1–3 s`);
  for (const k of ['headlines', 'captions', 'notes', 'sources', 'illustration']) if (!Array.isArray(s[k]) || s[k].length !== n) E.push(`${id}: ${k} must have one entry per beat`);
  (s.headlines || []).forEach((h, i) => { if (countUnits(h) > 12) E.push(`${id}: headline ${i} is ${countUnits(h)} > 12 字: ${h}`); });
  (s.sources || []).forEach((f, i) => { if (f == null) return; if (!facts[f]) E.push(`${id}: beat ${i} cites unknown fact ${f}`); else if (!facts[f].verified) E.push(`${id}: beat ${i} cites unverified fact ${f}`); });
  if (!s.place) E.push(`${id}: missing place line`);
  else if (countUnits(s.place) > 16) E.push(`${id}: place is ${countUnits(s.place)} > 16 字`);
  if (!s.core) E.push(`${id}: missing core idea`);
  else if (countUnits(s.core) > 34) E.push(`${id}: core idea is ${countUnits(s.core)} > 34 字`);
  (s.captions || []).forEach((c, i) => { if (countUnits(c) > 60) E.push(`${id}: caption ${i} is ${countUnits(c)} > 60 字`); });
  return E;
}

// reference vendors the slide can draw an icon for (deck/scenes/lib/phone.js VEND)
export const VENDORS = ['openai', 'claude', 'gemini', 'copilot'];

// the film's shape: title card → (2–4 story beats + one recap slide) × N → a finale that closes the film.
// Every story scene ends on its recap slide (that rhythm IS the format); the finale is the last scene and has none.
export function lintStructure(SCRIPT) {
  const E = [], fin = SCRIPT.filter((s) => s.finale);
  if (!fin.length) E.push('no finale: the last scene must be the closing card (finale: true) — see scene-cookbook#finale');
  if (fin.length > 1) E.push(`only one finale allowed (has ${fin.map((s) => s.id).join(', ')})`);
  if (fin.length && !SCRIPT[SCRIPT.length - 1].finale) E.push(`the finale must be the last scene (${fin[0].id} is not)`);
  for (const s of SCRIPT) {
    if (s.finale) continue;
    const B = s.beats || [];
    if (!s.slide || !B.length || !B[B.length - 1].phone) E.push(`${s.id}: no recap slide — every story scene ends on one (add SLIDES.${s.id})`);
  }
  return E;
}

// deck.json: the opening title card
export function lintMeta(meta) {
  const E = [];
  if (!meta || !meta.card || !String(meta.card.title || '').trim()) E.push('deck.json: card.title is required (the opening title card)');
  return E;
}

// whole-deck rules. cfg: { minScenes = 3, maxScenes = 15 } — set "lint": { "minScenes": … } in deck/deck.json
export function lintDeck({ SCRIPT, SLIDES = {}, REFS = {}, FACTS = {} }, { minScenes = 3, maxScenes = 15 } = {}) {
  const errs = [], ids = new Set();
  for (const s of SCRIPT) { if (ids.has(s.id)) errs.push(`duplicate id ${s.id}`); ids.add(s.id); errs.push(...lintScene(s, FACTS)); }
  errs.push(...lintStructure(SCRIPT));
  if (SCRIPT.length < minScenes || SCRIPT.length > maxScenes) errs.push(`needs ${minScenes}–${maxScenes} scenes (has ${SCRIPT.length})`);
  for (const k of Object.keys(SLIDES)) if (!ids.has(k)) errs.push(`SLIDES.${k}: no scene with id "${k}" (typo? the slide would be dropped)`);
  for (const [k, v] of Object.entries(REFS)) {
    if (!ids.has(k)) errs.push(`REFS.${k}: no scene with id "${k}"`);
    if (!SLIDES[k]) errs.push(`REFS.${k}: the scene has no slide to show references on`);
    for (const vend of Object.keys(v || {})) if (!VENDORS.includes(vend)) errs.push(`REFS.${k}: unknown vendor "${vend}" (known: ${VENDORS.join(', ')})`);
  }
  return errs;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const root = new URL('../deck/', import.meta.url);
  const { SCRIPT, SLIDES, REFS } = await import(new URL('script.js', root));
  const { FACTS } = await import(new URL('facts.js', root));
  const { readFileSync } = await import('node:fs');
  const meta = JSON.parse(readFileSync(new URL('deck.json', root), 'utf8')), cfg = meta.lint || {};
  const errs = [...lintMeta(meta), ...lintDeck({ SCRIPT, SLIDES, REFS, FACTS }, cfg)];
  const total = SCRIPT.reduce((a, s) => a + s.beats.length, 0);
  if (errs.length) { console.error(errs.join('\n')); process.exit(1); }
  console.log(`lint ok: ${SCRIPT.length} scenes, ${total} beats, ${Object.keys(SLIDES).length} slides`);
}
