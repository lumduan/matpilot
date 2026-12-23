#!/usr/bin/env node
// Makes the Learn course's robots, one file each (src/lib/learn/robot-pack.ts):
// public/vendor/learn/<robot>.pack.json, holding the model, its parts' sizes and every LDraw file
// its 3D drawing needs, so a level's page asks for one file instead of some 260. Runs after
// scripts/vendor-assets.mjs, before `next dev` and `next build`, from the same committed files
// (src/lib/ldraw/fixtures/, third_party/ldraw/) and with the pages' own code, which Vite bundles
// first because its imports carry no file extensions for plain Node.js.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const ldraw = join(root, 'third_party', 'ldraw');

const result = await build({
  configFile: false,
  root,
  logLevel: 'warn',
  publicDir: false,
  build: {
    write: false,
    minify: false,
    target: 'es2023',
    reportCompressedSize: false,
    lib: { entry: join(root, 'src', 'lib', 'learn', 'robot-pack.ts'), formats: ['es'] },
  },
});
const outputs = (Array.isArray(result) ? result : [result]).flatMap((one) => one.output);
const chunk = outputs.find((output) => output.type === 'chunk');
if (!chunk) throw new Error('Bundling src/lib/learn/robot-pack.ts produced no code.');
const { courseRobotPacks } = await import(
  `data:text/javascript;base64,${Buffer.from(chunk.code).toString('base64')}`
);

/** A file's text as a page reads it: UTF-8. */
const read = (...path) => new TextDecoder().decode(readFileSync(join(...path)));
const packs = await courseRobotPacks({
  boxes: JSON.parse(read(ldraw, 'boxes.json')),
  shapes: JSON.parse(read(ldraw, 'shapes.json')),
  model: (file) => read(root, 'src', 'lib', 'ldraw', 'fixtures', file),
  shape: (path) => read(ldraw, 'library', path),
});
for (const { url, text } of packs) {
  writeFileSync(join(root, 'public', ...url.split('/')), text);
  console.log(
    `Made public${url}, a Learn robot in one file (${Math.round(text.length / 1000)} kB).`,
  );
}
