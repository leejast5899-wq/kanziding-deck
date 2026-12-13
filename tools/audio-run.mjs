// npm run audio: measure every sound file and every scene's live mix (tools/audio-check.py), then judge it (audio-budget.mjs).
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
const py = process.platform === 'win32' ? 'python' : 'python3', out = 'verify-out/audio.json';
mkdirSync('verify-out', { recursive: true });
execFileSync(py, ['-X', 'utf8', '-I', 'tools/audio-check.py', 'docs/index.html', out], { stdio: ['ignore', 'ignore', 'inherit'] });
try { execFileSync(process.execPath, ['tools/audio-budget.mjs', out], { stdio: 'inherit' }); } catch { process.exit(1); }   // the verdict is already printed
