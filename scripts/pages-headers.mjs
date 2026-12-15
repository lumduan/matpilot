// Writes out/_headers, the headers Cloudflare Pages sends with the site (docs/adr/0032-cloudflare-pages.md
// D3), from docker/security-headers.conf, the file the preview image's nginx sends them from
// (src/lib/hosting/headers.ts). Runs after `next build`; scripts/verify-export.mjs checks it.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { HEADERS_FILE, headersProblems, pagesHeaders } from '../src/lib/hosting/headers.ts';

const OUT_DIR = 'out';
const text = pagesHeaders(readFileSync(join('docker', 'security-headers.conf'), 'utf8'));
const problems = headersProblems(text);
if (problems.length > 0) throw new Error(`out/${HEADERS_FILE}: ${problems.join('; ')}`);
writeFileSync(join(OUT_DIR, HEADERS_FILE), text);
const rules = text.split('\n').filter((line) => line.startsWith('/')).length;
console.log(`Pages headers: ${join(OUT_DIR, HEADERS_FILE)}, ${rules} rules.`);
