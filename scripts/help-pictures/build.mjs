// Builds ./gallery.ts into a page that shows every block's help picture (src/lib/blocks/help/):
//
//   docker compose run --rm dev node scripts/help-pictures/build.mjs [out-dir]
//
// then serve the folder (scripts/docs-pictures/serve.py <out-dir> 3399) and open it, or take
// pictures of it with ./shoot.py. The out-dir defaults to out-help-pictures/ (git ignores out*).
import { copyFileSync, cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { build } from 'vite';

const OUT = process.argv[2] ?? 'out-help-pictures';
mkdirSync(OUT, { recursive: true });
const result = await build({
  configFile: false,
  logLevel: 'warn',
  publicDir: false,
  build: {
    write: false,
    minify: false,
    target: 'es2022',
    reportCompressedSize: false,
    lib: { entry: 'scripts/help-pictures/gallery.ts', formats: ['iife'], name: 'HelpPictures' },
  },
});
const outputs = (Array.isArray(result) ? result : [result]).flatMap((one) => one.output);
const chunk = outputs.find((output) => output.type === 'chunk');
if (!chunk) throw new Error('Bundling the gallery produced no code.');
writeFileSync(join(OUT, 'gallery.js'), chunk.code);
copyFileSync('src/app/globals.css', join(OUT, 'globals.css'));
cpSync('public/parts', join(OUT, 'parts'), { recursive: true });
writeFileSync(
  join(OUT, 'index.html'),
  `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Help pictures</title>
<link rel="stylesheet" href="globals.css">
<style>
  body { margin: 16px; background: var(--surface); color: var(--text); }
  #grid { display: grid; grid-template-columns: repeat(auto-fill, 180px); gap: 12px; }
  .gallery-card { margin: 0; width: 176px; }
  .gallery-card svg, .gallery-none { display: block; width: 160px; height: 96px; }
  .gallery-none { border: 1px dashed var(--border); border-radius: 8px; display: grid; place-items: center; color: var(--muted); }
  figcaption { font-size: 11px; line-height: 1.3; margin-top: 4px; overflow-wrap: anywhere; }
</style>
</head>
<body>
<p id="count"></p>
<div id="grid"></div>
<script src="gallery.js"></script>
</body>
</html>
`,
);
console.log(`Help pictures: ${join(OUT, 'index.html')}`);
