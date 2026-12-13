// Fails if any source file could reach the network at runtime. Usage: node tools/audit-offline.mjs <dir>...
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
const BAD = [/\bfetch\s*\(/, /XMLHttpRequest/, /new\s+WebSocket/, /navigator\.sendBeacon/, /\bimport\s*\(\s*['"`]https?:/, /new\s+EventSource/];
const hits = [];
const walk = (d) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) { if (!/build|node_modules|vendor/.test(f)) walk(p); } else if (/\.(m?js)$/.test(f)) { const s = readFileSync(p, 'utf8'); BAD.forEach((r) => { if (r.test(s)) hits.push(`${p}: ${r}`); }); } } };
for (const d of process.argv.slice(2)) walk(d);
if (hits.length) { console.error(hits.join('\n')); process.exit(1); }
console.log('offline audit ok');
