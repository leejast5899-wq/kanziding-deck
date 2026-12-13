// Full check of the published film: boot, every scene × beat, transitions, network, errors, frame time.
import { execFileSync } from 'node:child_process';
const py = process.platform === 'win32' ? 'python' : 'python3';
execFileSync(py, ['-I', 'engine/tools/verify.py', 'docs/index.html', 'verify-out'], { stdio: 'inherit' });
