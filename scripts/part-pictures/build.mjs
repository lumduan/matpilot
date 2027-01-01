// Bundles ./scene.ts with the LDraw parts it draws into a page:
//
//   docker compose run --rm dev node scripts/part-pictures/build.mjs [out-dir]
//
// then serve the folder (scripts/docs-pictures/serve.py <out-dir> 3399) and take the pictures with
// ./shoot.py. The out-dir defaults to out-part-pictures/ (git ignores out*).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const ldraw = join(root, 'third_party', 'ldraw');
const OUT = process.argv[2] ?? 'out-part-pictures';
const read = (...path) => new TextDecoder().decode(readFileSync(join(...path)));

async function bundle(entry, format, name) {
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
      lib: { entry: join(root, entry), formats: [format], name },
    },
  });
  const outputs = (Array.isArray(result) ? result : [result]).flatMap((one) => one.output);
  const chunk = outputs.find((output) => output.type === 'chunk');
  if (!chunk) throw new Error(`Bundling ${entry} produced no code.`);
  return chunk.code;
}

const importCode = (code) =>
  import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
const { packModel, readShapeLibrary } = await importCode(
  await bundle('src/lib/ldraw/pack.ts', 'es'),
);
const { readBoxTable } = await importCode(await bundle('src/lib/ldraw/parts.ts', 'es'));
const shapes = readShapeLibrary(JSON.parse(read(ldraw, 'shapes.json')));
// The full circles, not the few-sided ones the moving 3D views use.
for (const key of [...shapes.files.keys()]) if (key.startsWith('8/')) shapes.files.delete(key);
const table = readBoxTable(JSON.parse(read(ldraw, 'boxes.json')));

// The LEGO logo moulded into some parts is one file of the library. MatPilot's pictures leave it out:
// a flat square of the same size stands in its place.
const LOGO = 's/12787s01.dat';
const PLAIN =
  '0 A flat square where the logo is\n0 BFC CERTIFY CCW\n' +
  '4 16 -15.5 0 -15.5 15.5 0 -15.5 15.5 0 15.5 -15.5 0 15.5\n';

// The black backs of the sensors are nearly white here (the maintainer's ask of 2026-12-30): on a
// block a sensor is 28 pixels high, and black is lost on its colour. What a sensor looks with, and
// the touch sensor's button, stay dark, so that one can tell them apart.
const BACKS = new Set(['u9408.dat', 'u9460.dat', 'u9470c01.dat', 'u9463.dat']);
const NEARLY_WHITE = '151';
/** The lit lights of the hub with a face, in a yellow that shows on its white lid. */
const lighter = (line) => {
  const t = line.split(' ');
  if (t[0] === '4' && t[1] === '226') return ['4', '25', ...t.slice(2)].join(' ');
  return t[0] === '1' && t[1] === '0' && BACKS.has(t.at(-1))
    ? ['1', NEARLY_WHITE, ...t.slice(2)].join(' ')
    : line;
};

/** Each part's own colour: the hub's lid, the motors' and the sensors' fronts; parts.json says
 * another (`colour`: the wheel's rim is black). Their blue, black and yellow are written in the
 * library's files. */
const WHITE = 15;
const PARTS = JSON.parse(read(root, 'scripts', 'part-pictures', 'parts.json'));
const packed = {};
for (const [name, { part, colour = WHITE }] of Object.entries(PARTS)) {
  const text = `0 ${name}\n0 Name: ${name}.ldr\n1 ${colour} 0 0 0 1 0 0 0 1 0 0 0 1 ${part}.dat\n`;
  const model = await packModel(text, `${name}.ldr`, shapes, table, async (path) =>
    path.endsWith(LOGO) ? PLAIN : read(ldraw, 'library', path),
  );
  const lacking = [...model.boxes, ...model.missing];
  if (lacking.length > 0) throw new Error(`${name}: no LDraw shape for ${lacking.join(', ')}.`);
  packed[name] = model.text.split('\n').map(lighter).join('\n');
}
mkdirSync(OUT, { recursive: true });
writeFileSync(
  join(OUT, 'scene.js'),
  await bundle('scripts/part-pictures/scene.ts', 'iife', 'PartScene'),
);
writeFileSync(
  join(OUT, 'parts.js'),
  `window.PART_PICTURES = ${JSON.stringify({ ldconfig: read(ldraw, 'LDConfig.ldr'), packed, views: PARTS })};`,
);
writeFileSync(
  join(OUT, 'index.html'),
  '<!doctype html><meta charset="utf-8"><title>Part pictures</title><script src="parts.js"></script><script src="scene.js"></script>',
);

// The course's robots from above, for a run's flat view (./robots.ts).
const { COURSE_ROBOTS, COURSE_MOVING, readCourseRobot, movingGeometry, frameMatrix } =
  await importCode(await bundle('scripts/part-pictures/robot-data.ts', 'es'));
const robots = {};
/** Where each moving part's axle is, seen from above, and which way it turns there (1: left). */
const axles = {};
for (const [kind, { file }] of Object.entries(COURSE_ROBOTS)) {
  const text = read(root, 'src', 'lib', 'ldraw', 'fixtures', file);
  const course = readCourseRobot(text, table, kind);
  if (!course) throw new Error(`${file} could not be read.`);
  const model = await packModel(text, file, shapes, table, async (path) =>
    path.endsWith(LOGO) ? PLAIN : read(ldraw, 'library', path),
  );
  const { parts } = movingGeometry(course.model, course.found.frame, table, COURSE_MOVING);
  robots[kind] = {
    packed: model.text,
    matrix: frameMatrix(course.found.frame),
    moving: parts.map((part) => part.name),
  };
  axles[kind] = Object.fromEntries(
    parts.map(({ name, point, direction }) => [
      name,
      { xMm: point[0], yMm: point[1], turns: Math.round(direction[2]) },
    ]),
  );
}

// The example robot as the Robots page shows it (./robot-views.json): its sensors white, as on the
// blocks.
const SENSOR = /^1 0 (.*) (37308c01|37316c01|37312c01)\.dat$/;
robots.ours = {
  ...robots.claw,
  packed: robots.claw.packed
    .split('\n')
    .map((line) => lighter(line.replace(SENSOR, `1 ${WHITE} $1 $2.dat`)))
    .join('\n'),
};
const views = JSON.parse(read(root, 'scripts', 'part-pictures', 'robot-views.json'));
writeFileSync(
  join(OUT, 'robots-scene.js'),
  await bundle('scripts/part-pictures/robots.ts', 'iife', 'RobotScene'),
);
writeFileSync(
  join(OUT, 'robots.js'),
  `window.ROBOT_PICTURES = ${JSON.stringify({ ldconfig: read(ldraw, 'LDConfig.ldr'), robots, views })};`,
);
writeFileSync(
  join(OUT, 'robots.html'),
  '<!doctype html><meta charset="utf-8"><title>Robot pictures</title><script src="robots.js"></script><script src="robots-scene.js"></script>',
);
writeFileSync(join(OUT, 'axles.json'), JSON.stringify(axles));
console.log(`Part pictures: ${Object.keys(packed).join(', ')} in ${join(OUT, 'index.html')}`);
