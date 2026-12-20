// Bundlers drop module directives; Next.js needs "use client" on the React entry to treat it as a client component.
import { readFileSync, writeFileSync } from 'node:fs';
const f = new URL('../dist/react.js', import.meta.url);
const src = readFileSync(f, 'utf8');
if (!src.startsWith('"use client"')) writeFileSync(f, '"use client";\n' + src);
