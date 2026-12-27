// Gzipped size of each entry, with what it pulls in. Fails if one goes over its budget.
import { readFileSync, readdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

// fileURLToPath, not .pathname: on Windows .pathname gives /C:/... and the path ends up as C:\C:\...
const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const BUDGET_KB = { 'index.js': 8.25, 'react.js': 8.5, 'element.js': 9.1 };

const deps = (file, seen = new Set()) => {
  if (seen.has(file)) return seen;
  seen.add(file);
  const src = readFileSync(join(dist, file), 'utf8');
  for (const m of src.matchAll(/from\s*["']\.\/([^"']+)["']|import\s*["']\.\/([^"']+)["']/g)) deps(m[1] || m[2], seen);
  return seen;
};

let fail = false;
for (const entry of Object.keys(BUDGET_KB)) {
  const files = [...deps(entry)];
  const kb = gzipSync(Buffer.concat(files.map(f => readFileSync(join(dist, f))))).length / 1024;
  const ok = kb <= BUDGET_KB[entry];
  if (!ok) fail = true;
  console.log(`${ok ? 'ok  ' : 'OVER'} ${entry.padEnd(11)} ${kb.toFixed(2)} KB gzipped (budget ${BUDGET_KB[entry]} KB)`);
}
console.log(`files in dist: ${readdirSync(dist).filter(f => f.endsWith('.js')).length}`);
process.exit(fail ? 1 : 0);
