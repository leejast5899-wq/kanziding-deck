// npm run perf [-- --save]  /  npm run perf:igpu [-- --save]: run the whole-film benchmark, then judge it against the budget.
// --save also refreshes the committed baseline perf/<profile>.json (checked by test/perf-budget.test.mjs).
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
const [profile = 'gpu', ...rest] = process.argv.slice(2), out = `verify-out/perf-${profile}.json`;
const py = process.platform === 'win32' ? 'python' : 'python3';
mkdirSync('verify-out', { recursive: true });
execFileSync(py, ['-X', 'utf8', '-I', 'tools/perf.py', 'docs/index.html', '--profile', profile, '--out', out, ...rest], { stdio: ['ignore', 'ignore', 'inherit'] });
execFileSync(process.execPath, ['tools/perf-budget.mjs', out, profile], { stdio: 'inherit' });
