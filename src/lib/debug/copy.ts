/**
 * The debug copy of a block program, for Debug on the real hub (ADR 0036): the program made from
 * the simulation's marked copy (ADR 0028, ../blocks/step-marks.ts), with each marker
 * `_mp_step(n, …)` turned into `_mp_dbg(n, …)`, the helper module `_mp_dbg.py` beside the program's
 * files (./hub-module.ts), and two more lines where the program's devices are made: the import, and
 * `_mp_dbg_devices(…)`, which hands the helper the program's hub, motors and sensors before the
 * first block.
 *
 * The rule the copy keeps, as the marked copy keeps its own: **each file less its debug lines is the
 * plain file, byte for byte** (`withoutDebugLines`); a copy that would break it is never made. The
 * debug lines are the markers, the import lines and the devices line, each a line of its own.
 *
 * Nothing here touches the Python shown, saved or sent by Run: Run sends the plain files, and the
 * hub's upload refuses `_mp_dbg` unless the page sends a debug copy on purpose
 * (../pybricks/upload.ts). The simulation's `_mp_step(` stays refused for the hub, always.
 *
 * This module imports nothing at run time but ./hub-module.ts and ../blocks/steps.ts, so the page
 * makes the copy without loading the block editor.
 */
import type { GeneratedProgram, ProgramSensor, StepBlock } from '../blocks/generator';
import { isStepMarkerLine } from '../blocks/steps';
import { DEBUG_MODULE, hubModule } from './hub-module';

/** The marker's name in the debug copy, and the call that hands over the devices. */
export const DEBUG_CALL = '_mp_dbg';
export const DEBUG_DEVICES_CALL = '_mp_dbg_devices';
export const DEBUG_FILE = `${DEBUG_MODULE}.py`;

/** A debug line: a marker, the devices line, or an import of the helper. */
const DEBUG_LINE = /^[ \t]*(?:_mp_dbg(?:_devices)?\(.*\)|from _mp_dbg import [\w, ]+)[ \t]*$/;

export const isDebugLine = (line: string): boolean => DEBUG_LINE.test(line);

/** `code` without its debug lines: for a file of the debug copy, the plain file. */
export function withoutDebugLines(code: string): string {
  return code
    .split('\n')
    .filter((line) => !isDebugLine(line))
    .join('\n');
}

/** Whether `code` is (part of) a debug copy: what Run must never send (../pybricks/upload.ts). */
export const hasDebugCode = (code: string): boolean => /(?:^|[^\w.])_mp_dbg\b/.test(code);

/** The letter a sensor's kind goes by in the devices line (./hub-module.ts, `_readings`). */
const SENSOR_KIND = { ColorSensor: 'c', UltrasonicSensor: 'd', ForceSensor: 'f' } as const;

/** What a sensor reading's key in a `@stp` line means (`#Cr`: port C's reflection). */
export interface DebugSensor {
  readonly key: string;
  readonly port: ProgramSensor['port'];
  readonly kind: ProgramSensor['kind'];
  readonly reading: 'reflection' | 'color' | 'distance' | 'force';
  /** The program's own name for it (`eye`, `colour_sensor_c`). */
  readonly name: string;
}

/** A file of the program as the hub is sent it (as `useHubRunner`'s `SourceFile`). */
export interface DebugFile {
  readonly name: string;
  readonly module: string;
  readonly code: string;
}

export interface HubDebugCopy {
  /** The program's files, main.py first, each with its debug lines; then `_mp_dbg.py`. */
  readonly files: readonly DebugFile[];
  /** blocks[n] is step n's block, as in the marked copy. */
  readonly blocks: readonly StepBlock[];
  /** The sensors the helper reads, by key; a sensor the program reads in another mode is left out. */
  readonly sensors: readonly DebugSensor[];
  /** Sensors left out, and why: the page says so. */
  readonly skipped: readonly ProgramSensor[];
  /** The program runs with run_task: the helper reads no sensors (./hub-module.ts). */
  readonly runsTasks: boolean;
}

/**
 * Readings of a sensor the program itself takes in another mode, or whose lights it uses: the
 * helper's own reading would switch the sensor's mode back and forth (./hub-module.ts).
 */
function otherMode(sensor: ProgramSensor, files: readonly { readonly code: string }[]): boolean {
  const name = sensor.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const uses = new RegExp(
    sensor.kind === 'ColorSensor'
      ? `(?:^|[^\\w.])${name}\\.(?:ambient\\(|lights\\.|(?:color|hsv)\\([^)]*surface\\s*=\\s*False)`
      : sensor.kind === 'UltrasonicSensor'
        ? `(?:^|[^\\w.])${name}\\.(?:presence\\(|lights\\.)`
        : '(?!)',
  );
  return files.some((file) => uses.test(file.code));
}

const indexOfMain = (lines: readonly string[]) =>
  lines.findIndex((line) => line.startsWith('# --- Main '));

/**
 * Puts `added` before the file's Main section, or at its end when it has none (a tab's module, or
 * setup.py: only definitions and the devices, so anything there runs before the first block).
 * No blank line comes with them, so the file less its debug lines is the plain file exactly.
 */
function insert(code: string, added: readonly string[]): string {
  const lines = code.split('\n');
  const main = indexOfMain(lines);
  // The file ends with a line break: at its end, the added lines go before it.
  const at = main >= 0 ? main : lines.at(-1) === '' ? lines.length - 1 : lines.length;
  lines.splice(at, 0, ...added);
  return lines.join('\n');
}

/**
 * The debug copy of `program`, made with `steps: true` (its `stepped`), or `null` when there is
 * none: no marked copy, or a copy that would break the rule above. A program with problems to fix
 * has one too, as it has Python; the page offers Debug only when it offers Run.
 */
export function hubDebugCopy(program: GeneratedProgram): HubDebugCopy | null {
  const stepped = program.stepped;
  if (!stepped) return null;
  const plain = program.files;
  if (stepped.files.length !== plain.length) return null;
  const { devices } = program;

  const sensors: DebugSensor[] = [];
  const skipped: ProgramSensor[] = [];
  for (const sensor of devices.sensors) {
    if (otherMode(sensor, plain)) {
      skipped.push(sensor);
      continue;
    }
    const reading = (key: string, what: DebugSensor['reading']): DebugSensor => ({
      key: `#${sensor.port}${key}`,
      port: sensor.port,
      kind: sensor.kind,
      reading: what,
      name: sensor.name,
    });
    if (sensor.kind === 'ColorSensor') {
      sensors.push(reading('r', 'reflection'), reading('c', 'color'));
    } else if (sensor.kind === 'UltrasonicSensor') {
      sensors.push(reading('d', 'distance'));
    } else {
      sensors.push(reading('f', 'force'));
    }
  }
  const read = devices.sensors.filter((sensor) => !skipped.includes(sensor));
  const tuple = (items: readonly string[]) =>
    items.length === 0 ? '()' : `(${items.join(', ')}${items.length === 1 ? ',' : ''})`;
  // Where Setup makes the devices. A program of several files with nothing to set up has no
  // setup.py: then nothing is handed over, and the helper makes its own hub at the first block.
  const devicesFile = plain.some((file) => file.name === devices.file) ? devices.file : null;
  const devicesLine = `${DEBUG_DEVICES_CALL}(${devices.hub ? 'hub' : 'None'}, ${tuple(
    devices.motors,
  )}, ${tuple(
    read.map((sensor) => `('${sensor.port}', ${sensor.name}, '${SENSOR_KIND[sensor.kind]}')`),
  )})`;

  const files: DebugFile[] = [];
  for (const [index, file] of plain.entries()) {
    const marked = stepped.files[index]!;
    if (marked.name !== file.name) return null;
    let markers = 0;
    const code = marked.code
      .split('\n')
      .map((line) => {
        if (!isStepMarkerLine(line)) return line;
        markers += 1;
        return line.replace(/_mp_step\(/, `${DEBUG_CALL}(`);
      })
      .join('\n');
    const names = [
      ...(markers > 0 ? [DEBUG_CALL] : []),
      ...(file.name === devicesFile ? [DEBUG_DEVICES_CALL] : []),
    ];
    const added =
      names.length === 0
        ? []
        : [
            `from ${DEBUG_MODULE} import ${names.join(', ')}`,
            ...(file.name === devicesFile ? [devicesLine] : []),
          ];
    const out = added.length > 0 ? insert(code, added) : code;
    // The rule: less its debug lines, the plain file.
    if (withoutDebugLines(out) !== file.code) return null;
    files.push({ name: file.name, module: file.module, code: out });
  }
  files.push({ name: DEBUG_FILE, module: DEBUG_MODULE, code: hubModule(stepped.blocks.length) });
  return {
    files,
    blocks: stepped.blocks,
    sensors: devicesFile ? sensors : [],
    skipped,
    runsTasks: program.runsTasks,
  };
}

/**
 * The line in the plain file for a line of the debug copy's file: what the hub's traceback says
 * (an error's `File "main.py", line 40`), as the page shows the plain file. `_mp_dbg.py` and a file
 * not in the copy keep their line.
 */
export function plainLineOfDebug(copy: HubDebugCopy, file: string, line: number): number {
  const debug = copy.files.find((each) => each.name === file);
  if (!debug || file === DEBUG_FILE) return line;
  const lines = debug.code.split('\n');
  let removed = 0;
  for (let i = 0; i < Math.min(line - 1, lines.length); i += 1) {
    if (isDebugLine(lines[i]!)) removed += 1;
  }
  return line - removed;
}
