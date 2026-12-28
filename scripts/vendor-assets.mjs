// Copies third-party runtime files that must be served from this site into public/vendor/
// (gitignored). Runs before `next dev` and `next build`. Nothing is loaded from a CDN:
// - ADR 0006: the mpy-cross WebAssembly binary.
// - ADR 0008: Blockly's media (images and cursors). Its sounds are not copied: the editor is
//   created with `sounds: false`, and its `media` option points here.
// - ADR 0016: pdf.js's worker and the files it reads while drawing a mat PDF (its WebAssembly
//   image and colour decoders, the ICC profile for CMYK, and the character maps), each folder
//   with its licence files. Not copied: its scripting engine (QuickJS), because MatPilot never runs
//   a PDF's scripts, and its standard fonts (some under a GPL-based licence): a PDF that names a
//   font without carrying it is drawn with the computer's own fonts, which a mat's pictures do not
//   need.
// - ADR 0016: MicroPython's WebAssembly port, which runs a program on a mat. Its loader is copied
//   as .js for the same reason as pdf.js's worker.
// - ADR 0020: the physics engine, Rapier's deterministic build (Apache-2.0), as one ES module with
//   its WebAssembly inside (the "-compat" package), with its licence; loaded by the run's worker
//   only when a mat has an object the robot can push. Copied as .js, like MicroPython's loader.
// - ADR 0017: the LDraw parts' sizes and the shapes the 3D view draws, with the colours
//   (LDConfig.ldr) and the library's licence files (made from the LDraw parts library by
//   scripts/ldraw-library.mjs and committed in third_party/ldraw/), for making a robot from a LEGO
//   model.
// - ADR 0022: MatPilot's own example claw robot (src/lib/ldraw/fixtures/claw-bot.ldr), the Learn
//   course's robot, served beside the parts it uses so the course and the tests read one file.
//   The Robots page's "Try an example" adds it too (src/lib/robots/example.ts). Its printable
//   building guide (scripts/build-guides/) goes beside it.
// - MatPilot's own example mat, Harbour Town (scripts/docs-pictures/readme-mat/harbour-town.pdf,
//   drawn by make_mat.py and printed by readme_pictures.py), which the Mats page's "Try an
//   example" adds (src/lib/mats/example.ts).
// - The licences of what the site serves: NOTICE as /NOTICE.txt (gitignored), and each vendored
//   package's licence file beside it (MicroPython's from third_party/micropython/, since its npm
//   package ships none). The bundled JavaScript loses its licence comments when it is minified;
//   NOTICE carries them.
import {
  copyFileSync,
  cpSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const vendorDir = join(root, 'public', 'vendor');

mkdirSync(vendorDir, { recursive: true });

// Every third-party licence MatPilot redistributes, served with the site (NOTICE, at the root).
copyFileSync(join(root, 'NOTICE'), join(root, 'public', 'NOTICE.txt'));
console.log('Copied NOTICE to public/NOTICE.txt.');

const mpyCrossDir = dirname(require.resolve('@pybricks/mpy-cross-v6/package.json'));
copyFileSync(join(mpyCrossDir, 'build', 'mpy-cross-v6.wasm'), join(vendorDir, 'mpy-cross-v6.wasm'));
copyFileSync(join(mpyCrossDir, 'LICENSE'), join(vendorDir, 'mpy-cross-v6.LICENSE.txt'));
console.log(
  'Vendored public/vendor/mpy-cross-v6.wasm and its LICENSE from @pybricks/mpy-cross-v6.',
);

// Blockly's "exports" hide package.json; its main entry (index.js) sits in the package root.
const blocklyMedia = join(dirname(require.resolve('blockly')), 'media');
const mediaDir = join(vendorDir, 'blockly-media');
rmSync(mediaDir, { recursive: true, force: true });
mkdirSync(mediaDir, { recursive: true });
const media = readdirSync(blocklyMedia).filter((name) => !name.endsWith('.mp3'));
for (const name of media) copyFileSync(join(blocklyMedia, name), join(mediaDir, name));
// Apache-2.0, section 4(a): its licence goes with the files.
copyFileSync(join(dirname(require.resolve('blockly')), 'LICENSE'), join(mediaDir, 'LICENSE'));
console.log(
  `Vendored ${media.length} Blockly media files and Blockly's LICENSE to public/vendor/blockly-media/.`,
);

// pdf.js (ADR 0016). Its "exports" hide package.json; build/pdf.mjs sits under the package root.
const pdfjsDir = join(dirname(require.resolve('pdfjs-dist')), '..');
const pdfjsOut = join(vendorDir, 'pdfjs');
rmSync(pdfjsOut, { recursive: true, force: true });
mkdirSync(join(pdfjsOut, 'wasm'), { recursive: true });
// The worker: pdf.js's build for older browsers (`legacy`), as the page loads it
// (src/lib/mats/picture.ts; the two must be the same build), with src/lib/mats/older-browsers.ts
// before it and its newest syntax written the older way, for the browsers in package.json. Written
// as .js: every static host serves .js as JavaScript, while some serve .mjs as plain bytes, which
// browsers refuse for a module worker.
const { browserslist } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const pdfWorker = await build({
  configFile: false,
  logLevel: 'warn',
  publicDir: false,
  root,
  build: {
    write: false,
    target: browserslist.map((browser) => browser.replace(' ', '')),
    reportCompressedSize: false,
    lib: { entry: 'src/lib/mats/pdf-worker.ts', formats: ['es'], fileName: 'pdf.worker.min' },
    rolldownOptions: { output: { minify: true } },
  },
});
const pdfWorkerCode = (Array.isArray(pdfWorker) ? pdfWorker : [pdfWorker])
  .flatMap((one) => one.output)
  .filter((output) => output.type === 'chunk');
if (pdfWorkerCode.length !== 1) throw new Error("Bundling pdf.js's worker did not give one file.");
// Apache-2.0, section 4: the file's own notice stays, and says that the file was changed.
const pdfNotice = readFileSync(
  join(pdfjsDir, 'legacy', 'build', 'pdf.worker.min.mjs'),
  'utf8',
).match(/^\/\*\*[\s\S]*?\*\//)[0];
writeFileSync(
  join(pdfjsOut, 'pdf.worker.min.js'),
  `${pdfNotice}\n// Changed by MatPilot's build: its syntax for older browsers, with src/lib/mats/older-browsers.ts first.\n${pdfWorkerCode[0].code}`,
);
copyFileSync(join(pdfjsDir, 'LICENSE'), join(pdfjsOut, 'LICENSE'));
const wasmFiles = readdirSync(join(pdfjsDir, 'wasm')).filter((name) => !/quickjs/i.test(name));
for (const name of wasmFiles) {
  copyFileSync(join(pdfjsDir, 'wasm', name), join(pdfjsOut, 'wasm', name));
}
for (const folder of ['iccs', 'cmaps']) {
  cpSync(join(pdfjsDir, folder), join(pdfjsOut, folder), { recursive: true });
}
console.log(
  `Vendored pdf.js's worker, ${wasmFiles.length} decoder files, and its ICC profile and character maps to public/vendor/pdfjs/.`,
);

// MicroPython (ADR 0016, step 7c).
const micropythonDir = dirname(
  require.resolve('@micropython/micropython-webassembly-pyscript/package.json'),
);
const micropythonOut = join(vendorDir, 'micropython');
rmSync(micropythonOut, { recursive: true, force: true });
mkdirSync(micropythonOut, { recursive: true });
copyFileSync(join(micropythonDir, 'micropython.mjs'), join(micropythonOut, 'micropython.js'));
copyFileSync(join(micropythonDir, 'micropython.wasm'), join(micropythonOut, 'micropython.wasm'));
// The package ships no licence file: MicroPython's own, kept in third_party/micropython/.
for (const name of ['LICENSE', 'THIRD-PARTY.txt']) {
  copyFileSync(join(root, 'third_party', 'micropython', name), join(micropythonOut, name));
}
console.log(
  'Vendored MicroPython (loader and WebAssembly) and its licences to public/vendor/micropython/.',
);

// Rapier (ADR 0020, step 13a). Its "exports" hide package.json; dist/rapier.cjs is its main entry.
const rapierDist = dirname(require.resolve('@dimforge/rapier3d-deterministic-compat'));
const rapierOut = join(vendorDir, 'rapier');
rmSync(rapierOut, { recursive: true, force: true });
mkdirSync(rapierOut, { recursive: true });
copyFileSync(join(rapierDist, 'rapier.mjs'), join(rapierOut, 'rapier.js'));
copyFileSync(join(rapierDist, '..', 'LICENSE'), join(rapierOut, 'LICENSE'));
console.log('Vendored Rapier (deterministic, WebAssembly inside) to public/vendor/rapier/.');

// LDraw (ADR 0017): committed in the repository, copied as is.
const ldrawDir = join(root, 'third_party', 'ldraw');
const ldrawOut = join(vendorDir, 'ldraw');
rmSync(ldrawOut, { recursive: true, force: true });
mkdirSync(ldrawOut, { recursive: true });
const ldrawFiles = [
  'boxes.json',
  'shapes.json',
  'LDConfig.ldr',
  'CAreadme.txt',
  'CAlicense.txt',
  'CAlicense4.txt',
];
for (const name of ldrawFiles) copyFileSync(join(ldrawDir, name), join(ldrawOut, name));
cpSync(join(ldrawDir, 'library'), join(ldrawOut, 'library'), { recursive: true });
console.log(
  "Vendored the LDraw parts' sizes and shapes, the colours and the library's licence files to public/vendor/ldraw/.",
);

const learnDir = join(vendorDir, 'learn');
mkdirSync(learnDir, { recursive: true });
// The course's robots (src/lib/learn/course-robot.ts): the claw robot, unit 12's with the
// parking sensor, project 2's with the distance sensor at its front and project 6's with the touch
// sensor there (ADR 0033, D6 C).
const courseRobots = [
  'claw-bot.ldr',
  'claw-bot-parking.ldr',
  'claw-bot-cruise.ldr',
  'claw-bot-bumper.ldr',
];
for (const name of courseRobots) {
  copyFileSync(join(root, 'src', 'lib', 'ldraw', 'fixtures', name), join(learnDir, name));
}
console.log(
  `Copied public/vendor/learn/${courseRobots.join(', ')}, the Learn course robots (ADR 0022).`,
);
// The claw robot's printable building guide (scripts/build-guides/README.md), which Learn level 0-2
// and the Docs' Learn page link to (COURSE_GUIDE_URL).
copyFileSync(
  join(root, 'scripts', 'build-guides', 'claw-bot', 'claw-bot-build-guide.pdf'),
  join(learnDir, 'claw-bot-build-guide.pdf'),
);
console.log(
  "Copied public/vendor/learn/claw-bot-build-guide.pdf, the claw robot's building guide.",
);

// The Mats page's example mat (src/lib/mats/example.ts, EXAMPLE_MAT_URL).
const examplesDir = join(vendorDir, 'examples');
mkdirSync(examplesDir, { recursive: true });
copyFileSync(
  join(root, 'scripts', 'docs-pictures', 'readme-mat', 'harbour-town.pdf'),
  join(examplesDir, 'harbour-town.pdf'),
);
console.log("Copied public/vendor/examples/harbour-town.pdf, the Mats page's example mat.");
