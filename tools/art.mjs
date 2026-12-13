// Art & reference images through an image model — Codex CLI by default (any model works: run the prompt yourself and
// drop the PNG at the printed path). Prompts come from templates so every image obeys the keying contract.
//
//   npm run art -- <kind> <name> "<subject>" [--area <area>] [--run]
//     kind: character | pov | keyart | prop        style anchor: art-src/style.md (created on first use — edit it!)
//   → writes art-src/<group>/<name>.prompt.md, and with --run calls Codex (stdin closed, sandboxed, logged), then prints
//     the next step (keyart.py / pov.py / key-art conversion / five-differences loop).
import { readFileSync, writeFileSync, existsSync, mkdirSync, statSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname } from 'node:path';

export const KINDS = ['character', 'pov', 'keyart', 'prop'];
const GROUP = { character: 'cast', pov: 'pov', keyart: 'title' };
export const outPath = (kind, name, area = 'misc') => (kind === 'prop' ? `art-src/ref/${area}/${name}.png` : `art-src/${GROUP[kind]}/${name}.png`);

export const DEFAULT_STYLE = 'Hand-cut paper diorama look: layered matte paper with visible fibre grain, slightly translucent tissue where light passes, ' +
  'thin gold-foil edges, warm lantern-like key light and cool fill, soft painterly shading, no text, no logos, no watermark.';

const BODY = {
  character: (s) => `A single character, ${s}. Full body, head to feet, centred, facing as described, a clean readable silhouette with ` +
    'a little margin on every side. Background: one flat pure #00FF00 green, edge to edge, no gradient, no floor, no ground shadow, ' +
    'no props touching the frame edge, no green anywhere on the character. Portrait 1024×1536.',
  pov: (s) => `First-person view: ${s}, holding a smartphone in landscape orientation, axis-aligned, the phone about 60% of the image ` +
    'width, slightly below centre. The phone screen is one flat pure #FF00FF magenta rectangle (no reflections, no UI). ' +
    'Background: flat pure #00FF00 green, no shadow. Landscape 1536×1024.',
  keyart: (s) => `Key art for the title card of a short film: ${s}. One continuous 16:9 painting, 1920×1080. Keep the left third calm ` +
    '(sky or soft distance) for the film title; the main subject sits in the right two thirds. Cinematic depth, no lettering.',
  prop: (s) => `A reference study of ${s}, for building it as a paper model: a clear three-quarter view showing the full silhouette, ` +
    'proportions, materials and the key details, on a plain light neutral background, evenly lit. No people, no text.',
};

export function buildPrompt(kind, { name, subject, style = DEFAULT_STYLE, area } = {}) {
  if (!KINDS.includes(kind)) throw new Error(`unknown kind "${kind}" (${KINDS.join(', ')})`);
  if (!name || !subject || !String(subject).trim()) throw new Error('name and subject are required');
  return `Generate one image and save it as ${outPath(kind, name, area)} (PNG).\n\nStyle (keep identical across every image of this film): ${style}\n\n${BODY[kind](subject.trim())}\n`;
}

export const codexArgs = (prompt) => ['exec', '--skip-git-repo-check', '--sandbox', 'workspace-write', '-C', '.', prompt];

export function nextStep(kind, out) {
  return {
    character: `key it and register it: python -I tools/keyart.py ${out}   (→ deck/assets/<name>.webp + deck/scenes/lib/cast.js)`,
    pov: `key it and find the screen: python -I tools/pov.py ${out}   (→ deck/assets/pov_phone.webp + deck/scenes/lib/pov.js)`,
    keyart: `convert for the title card: save as deck/assets/keyart.webp (1920 wide, WebP q≈86), rebuild, check ?title`,
    prop: `use it as the reference: build the prop in deck/scenes/lib/props-<area>.js and run the five-differences loop (quality-loop.md)`,
  }[kind];
}

// How to launch Codex. Windows: `codex` on PATH is a .cmd shim (spawn can't run it without a shell, and a shell mangles a
// long prompt), so run the npm package's JS entry with node. Unresolvable → an error that says so (not "please log in").
export function resolveCodex({ platform = process.platform, npmRoot = '', node = process.execPath, exists = existsSync } = {}) {
  if (platform !== 'win32') return { cmd: 'codex', pre: [] };
  const js = `${npmRoot}/@openai/codex/bin/codex.js`;
  return exists(js) ? { cmd: node, pre: [js] } : { cmd: null, pre: [], error: `cannot find the Codex launcher (${js}); install with npm i -g @openai/codex` };
}

// A run counts only if it succeeded AND wrote the PNG after it started (an image from an earlier run is not a result).
export const generated = (run, stat, startMs) => !!(run && run.status === 0 && stat && stat.mtimeMs >= startMs);

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const a = process.argv.slice(2), run = a.includes('--run'), ai = a.indexOf('--area'), area = ai >= 0 ? a[ai + 1] : undefined;
  const [kind, name, subject] = a.filter((x, i) => !x.startsWith('--') && !(ai >= 0 && i === ai + 1));
  if (!KINDS.includes(kind) || !name || !subject) { console.error('usage: npm run art -- <character|pov|keyart|prop> <name> "<subject>" [--area <area>] [--run]'); process.exit(1); }
  const styleFile = 'art-src/style.md';
  if (!existsSync(styleFile)) { mkdirSync('art-src', { recursive: true }); writeFileSync(styleFile, DEFAULT_STYLE + '\n'); console.log(`created ${styleFile} — edit it: it is the style anchor for every image`); }
  const style = readFileSync(styleFile, 'utf8').trim(), out = outPath(kind, name, area), prompt = buildPrompt(kind, { name, subject, style, area });
  mkdirSync(dirname(out), { recursive: true }); const pf = out.replace(/\.png$/, '.prompt.md'); writeFileSync(pf, prompt); console.log(`prompt → ${pf}`);
  if (!run) { console.log(`next: generate it from that prompt and save it as ${out} — if you are Codex with image generation, do it yourself now; otherwise --run calls the Codex CLI, or paste the prompt into any image model`); process.exit(0); }
  const npmRoot = process.platform === 'win32' ? spawnSync('npm root -g', { encoding: 'utf8', shell: true }).stdout.trim() : '';
  const cx = resolveCodex({ npmRoot }); if (!cx.cmd) { console.error(cx.error); process.exit(1); }
  const codex = [cx.cmd, cx.pre];
  const ver = spawnSync(codex[0], [...codex[1], '--version'], { encoding: 'utf8' });
  if (ver.status !== 0) { console.error('Codex CLI did not start (' + (ver.error ? ver.error.message : 'exit ' + ver.status) + ') — or generate the image elsewhere and save it as ' + out); process.exit(1); }
  const log = out.replace(/\.png$/, '.codex-log.txt').replace(/[^/]+$/, (f) => 'codex-log-' + f.replace('.codex-log.txt', '.txt'));
  console.log(`codex ${ver.stdout.trim()} — generating ${out} (log: ${log}) …`);
  const t0 = Date.now() - 2000;   // 2 s slack for coarse file-system clocks
  const r = spawnSync(codex[0], [...codex[1], ...codexArgs(prompt)], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 << 20 });
  writeFileSync(log, (r.stdout || '') + (r.stderr || ''));
  if (!generated(r, existsSync(out) ? statSync(out) : null, t0)) { console.error(`no new image at ${out} (codex exit ${r.status}) — see ${log}`); process.exit(1); }
  console.log(`done: ${out}\nlook at it with the user, then: ${nextStep(kind, out)}`);
}
