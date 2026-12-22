#!/usr/bin/env node
// Runs after `next build` (ADR 0024, MatPilot without the internet). It writes:
//   out/offline-files.json  every file of the export with its SHA-256 (first 32 hex digits) and
//                           size, the security headers (docker/security-headers.conf), and the
//                           build's version: the hash of both, so a deploy that changes only a
//                           header is a new version too (ADR 0024 D11);
//   out/sw.js               the service worker, bundled from src/lib/offline/sw.ts with the
//                           version, the bytes and the number of files put in, so every build
//                           whose files differ is a new worker.
// scripts/verify-export.mjs then checks both against out/.

import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { build } from 'vite';
import {
  HASH_DIGITS,
  keepsOffline,
  LIST_PATH,
  listText,
  VERSION_DIGITS,
  WORKER_PATH,
} from '../src/lib/offline/files.ts';
import { nginxHeaders } from '../src/lib/hosting/headers.ts';

const OUT_DIR = 'out';

function* walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(path);
    else if (entry.isFile()) yield path;
  }
}

const files = [];
for (const file of walk(OUT_DIR)) {
  const path = `/${relative(OUT_DIR, file).split(sep).join('/')}`;
  if (!keepsOffline(path)) continue;
  const bytes = readFileSync(file);
  const hash = createHash('sha256').update(bytes).digest('hex').slice(0, HASH_DIGITS);
  files.push([path, hash, statSync(file).size]);
}
files.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));

const headers = nginxHeaders(readFileSync(join('docker', 'security-headers.conf'), 'utf8'));
const version = createHash('sha256')
  .update(listText({ files, headers }))
  .digest('hex')
  .slice(0, VERSION_DIGITS);
const bytes = files.reduce((sum, [, , size]) => sum + size, 0);
const list = { version, built: new Date().toISOString(), bytes, headers, files };
writeFileSync(join(OUT_DIR, LIST_PATH), JSON.stringify(list));

const result = await build({
  configFile: false,
  logLevel: 'warn',
  publicDir: false,
  define: {
    __MATPILOT_OFFLINE_VERSION__: JSON.stringify(version),
    __MATPILOT_OFFLINE_BYTES__: JSON.stringify(bytes),
    __MATPILOT_OFFLINE_FILES__: JSON.stringify(files.length),
  },
  build: {
    write: false,
    minify: false,
    target: 'es2022',
    reportCompressedSize: false,
    lib: { entry: 'src/lib/offline/sw.ts', formats: ['iife'], name: 'MatPilotOffline' },
  },
});
const outputs = (Array.isArray(result) ? result : [result]).flatMap((one) => one.output);
const chunk = outputs.find((output) => output.type === 'chunk');
if (!chunk) throw new Error('Bundling src/lib/offline/sw.ts produced no code.');
writeFileSync(
  join(OUT_DIR, WORKER_PATH),
  `// MatPilot's service worker (docs/adr/0024-offline-app.md), built from src/lib/offline/sw.ts.\n${chunk.code}`,
);

console.log(
  `Offline copy: ${files.length} files, ${(bytes / 1e6).toFixed(1)} MB, version ${version} (${LIST_PATH}, ${WORKER_PATH}).`,
);
