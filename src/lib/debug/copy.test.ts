/**
 * The hub's debug copy (ADR 0036): for every toolbox block, without and with run_task, under a
 * "when" block and in tabs with shared variables, each file less its debug lines is the plain file,
 * byte for byte; every marker of the simulation's marked copy is the hub's marker; the devices are
 * handed over where they are made; every file, the helper module too, compiles with the real
 * compiler; and the hub's upload refuses the copy unless Debug sends it.
 */
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { FUNCTION_BLOCKS } from '@/lib/blocks/functions';
import { generateTabs, type GenerateOptions } from '@/lib/blocks/generator';
import { registerBlocks } from '@/lib/blocks/register';
import { SHARED_BLOCKS, SHARED_VARIABLE_TYPE } from '@/lib/blocks/shared';
import { isStepMarkerLine } from '@/lib/blocks/steps';
import type { ProgramTab } from '@/lib/blocks/tabs';
import { TASKS_BLOCK } from '@/lib/blocks/tasks';
import {
  HUB_LEFT,
  asStatements,
  chain,
  disposeOpened,
  num,
  openProgram,
  toolboxGroups,
  whenHat,
  type State,
} from '@/lib/blocks/test-programs';
import { compilePython } from '@/lib/pybricks/compiler';
import { compileUpload } from '@/lib/pybricks/upload';
import {
  DEBUG_FILE,
  hasDebugCode,
  hubDebugCopy,
  isDebugLine,
  plainLineOfDebug,
  withoutDebugLines,
  type HubDebugCopy,
} from './copy';
import { DEBUG_MODULE } from './hub-module';

beforeAll(() => registerBlocks());

// The compiler's Emscripten loader reads the .wasm from disk only when fetch is absent
// (see src/lib/pybricks/compiler.golden.test.ts).
beforeEach(() => {
  vi.stubGlobal('fetch', undefined);
});

afterEach(() => disposeOpened());

async function expectCompiles(name: string, code: string) {
  const outcome = await compilePython(code, { sourceName: name });
  expect(
    outcome.ok,
    outcome.ok ? '' : `${name}: ${outcome.error.message} (line ${outcome.error.line})\n${code}`,
  ).toBe(true);
}

const markerLines = (code: string, call: string) =>
  code.split('\n').filter((line) => new RegExp(`^\\s*${call}\\(\\d+`).test(line));

/** The rule of the debug copy, and what it must have. */
async function expectDebugCopy(
  program: ProgramTab[],
  options: GenerateOptions = {},
): Promise<HubDebugCopy> {
  const generated = generateTabs(program, { ...options, steps: true });
  const stepped = generated.stepped!;
  expect(stepped).toBeDefined();
  const copy = hubDebugCopy(generated)!;
  expect(copy, 'the debug copy').not.toBeNull();
  expect(copy.files.map((file) => file.name)).toEqual([
    ...generated.files.map((file) => file.name),
    DEBUG_FILE,
  ]);
  expect(copy.files.map((file) => file.module)).toEqual([
    ...generated.files.map((file) => file.module),
    DEBUG_MODULE,
  ]);
  expect(copy.blocks).toBe(stepped.blocks);
  for (const [i, plain] of generated.files.entries()) {
    const file = copy.files[i]!;
    // The rule: less its debug lines, the plain file.
    expect(withoutDebugLines(file.code), file.name).toBe(plain.code);
    expect(file.code).not.toContain('_mp_step(');
    // The hub's marker where the simulation's was, with the same arguments.
    const marked = stepped.files[i]!.code.split('\n').filter(isStepMarkerLine);
    expect(markerLines(file.code, '_mp_dbg')).toEqual(
      marked.map((line) => line.replace('_mp_step(', '_mp_dbg(')),
    );
    const imports = file.code.split('\n').filter((line) => line.startsWith('from _mp_dbg import'));
    const devicesHere = file.name === generated.devices.file;
    const needs = [
      ...(marked.length > 0 ? ['_mp_dbg'] : []),
      ...(devicesHere ? ['_mp_dbg_devices'] : []),
    ];
    expect(imports, file.name).toEqual(
      needs.length > 0 ? [`from _mp_dbg import ${needs.join(', ')}`] : [],
    );
    expect(file.code.split('\n').filter((line) => line.startsWith('_mp_dbg_devices(')).length).toBe(
      devicesHere ? 1 : 0,
    );
  }
  // Every file compiles, the helper module too.
  for (const file of copy.files) await expectCompiles(file.name, file.code);
  return copy;
}

describe('the debug copy of every toolbox block (ADR 0036)', () => {
  it('is the plain program less its debug lines, in a program without run_task', async () => {
    for (const group of toolboxGroups()) {
      await expectDebugCopy(openProgram([{ name: 'main', program: asStatements(group) }]));
    }
  });

  it('is the plain program less its debug lines, in a program that runs with run_task', async () => {
    for (const group of toolboxGroups()) {
      for (const mode of ['ALL', 'RACE']) {
        const program = openProgram([
          {
            name: 'main',
            program: [
              {
                type: TASKS_BLOCK,
                fields: { MODE: mode },
                extraState: { parts: 2 },
                inputs: {
                  DO0: { block: chain(asStatements(group)) },
                  DO1: { block: { type: 'mp_wait_seconds', inputs: { SECONDS: num(1) } } },
                },
              },
            ],
          },
        ]);
        const copy = await expectDebugCopy(program);
        expect(copy.runsTasks).toBe(true);
      }
      const team = openProgram([{ name: 'main', program: asStatements(group) }]);
      expect((await expectDebugCopy(team, { runTask: true })).runsTasks).toBe(true);
    }
  });

  it('is the plain program less its debug lines under a “when” block', async () => {
    for (const group of toolboxGroups()) {
      await expectDebugCopy(
        openProgram([
          {
            name: 'main',
            program: [{ type: 'mp_forever' }],
            blocks: [whenHat(HUB_LEFT, asStatements(group))],
          },
        ]),
      );
    }
  });

  it('hands the devices over at the end of setup.py in a program of several files', async () => {
    const shared = { name: 'score', id: 'v-score', type: SHARED_VARIABLE_TYPE };
    const change: State = {
      type: SHARED_BLOCKS.change,
      fields: { VAR: { id: 'v-score' } },
      inputs: { DELTA: num(1) },
    };
    const program = openProgram([
      {
        name: 'main',
        program: [
          {
            type: FUNCTION_BLOCKS.call,
            fields: { FUNC: 'def-spin' },
            extraState: { name: 'spin', inputs: [] },
          },
          change,
        ],
        variables: [shared],
      },
      {
        name: 'moves',
        blocks: [
          {
            type: FUNCTION_BLOCKS.define,
            id: 'def-spin',
            x: 0,
            y: 400,
            fields: { NAME: 'spin' },
            inputs: {
              DO: {
                block: chain([
                  {
                    type: 'mp_motor_run_angle',
                    fields: { MOTOR: { id: 'd-arm' } },
                    inputs: { SPEED: num(500), ANGLE: num(90) },
                  },
                  change,
                ]),
              },
            },
          },
        ],
        variables: [shared],
      },
    ]);
    const copy = await expectDebugCopy(program);
    const names = copy.files.map((file) => file.name);
    expect(names).toEqual(['main.py', 'moves.py', 'setup.py', DEBUG_FILE]);
    const setup = copy.files
      .find((file) => file.name === 'setup.py')!
      .code.trimEnd()
      .split('\n');
    expect(setup.slice(-2)).toEqual([
      'from _mp_dbg import _mp_dbg_devices',
      "_mp_dbg_devices(None, (arm,), (('D', eye, 'c'), ('E', sonar, 'd'), ('F', button, 'f')))",
    ]);
    // A tab's module: the import at its end; main.py: before its Main section.
    const moves = copy.files
      .find((file) => file.name === 'moves.py')!
      .code.trimEnd()
      .split('\n');
    expect(moves.at(-1)).toBe('from _mp_dbg import _mp_dbg');
    const main = copy.files[0]!.code.split('\n');
    const at = main.indexOf('from _mp_dbg import _mp_dbg');
    expect(main[at + 1]).toMatch(/^# --- Main /);
    expect(main.join('\n')).toMatch(/_mp_dbg\(\d+, globals\(\), 'setup\.score'\)/);
  });
});

describe('the devices handed over', () => {
  it('are the program’s hub, every motor (the drive base’s too) and its sensors', async () => {
    const program = openProgram([
      {
        name: 'main',
        program: [
          {
            type: 'mp_move',
            fields: { DIRECTION: 'FORWARD', UNIT: 'MM' },
            inputs: { AMOUNT: num(100) },
          },
          { type: 'mp_hub_beep' },
        ],
      },
    ]);
    const copy = await expectDebugCopy(program);
    const main = copy.files[0]!.code;
    expect(main).toContain(
      "_mp_dbg_devices(hub, (arm, left_wheel, right_wheel), (('D', eye, 'c'), ('E', sonar, 'd'), ('F', button, 'f')))",
    );
    expect(copy.sensors.map((sensor) => sensor.key)).toEqual(['#Dr', '#Dc', '#Ed', '#Ff']);
  });

  it('leave out a sensor the program also reads in another mode', async () => {
    const program = openProgram([
      {
        name: 'main',
        program: [
          {
            type: 'mp_print',
            inputs: {
              VALUE: { block: { type: 'mp_color_ambient', fields: { SENSOR: { id: 'd-eye' } } } },
            },
          },
        ],
      },
    ]);
    const copy = await expectDebugCopy(program);
    expect(copy.skipped.map((sensor) => sensor.name)).toEqual(['eye']);
    expect(copy.sensors.map((sensor) => sensor.key)).toEqual(['#Ed', '#Ff']);
    expect(copy.files[0]!.code).toContain("(('E', sonar, 'd'), ('F', button, 'f'))");
  });

  it('are none in a program without devices, whose helper makes its own hub', async () => {
    const copy = await expectDebugCopy(
      openProgram([
        { name: 'main', bare: true, program: [{ type: 'mp_print', inputs: { VALUE: num(1) } }] },
      ]),
    );
    expect(copy.files[0]!.code).toContain('_mp_dbg_devices(None, (), ())');
    expect(copy.sensors).toEqual([]);
  });
});

describe('a program with no debug copy', () => {
  it('is one made without steps', () => {
    const program = openProgram([
      { name: 'main', program: [{ type: 'mp_print', inputs: { VALUE: num(1) } }] },
    ]);
    expect(hubDebugCopy(generateTabs(program))).toBeNull();
  });
});

describe('the hub’s upload', () => {
  it('refuses the debug copy from Run, and sends it from Debug', async () => {
    const copy = await expectDebugCopy(
      openProgram([{ name: 'main', program: [{ type: 'mp_print', inputs: { VALUE: num(1) } }] }]),
    );
    const files = copy.files.map((file) => ({ ...file }));
    const refused = await compileUpload(files);
    expect(refused.ok).toBe(false);
    if (!refused.ok) {
      expect(refused.file).toBe('main.py');
      expect(refused.error.message).toContain('debug copy');
      expect(refused.error.line).toBe(
        copy.files[0]!.code.split('\n').findIndex((line) => line.includes('_mp_dbg')) + 1,
      );
    }
    // The helper module alone is refused too.
    const alone = await compileUpload([{ name: DEBUG_FILE, module: DEBUG_MODULE, code: '' }]);
    expect(alone.ok).toBe(false);
    const sent = await compileUpload(files, { hubDebug: true });
    expect(sent.ok).toBe(true);
    // The simulation's marked copy stays refused, even from Debug.
    const marked = await compileUpload(
      [{ name: 'main.py', module: '__main__', code: '_mp_step(0)\nprint(1)\n' }],
      { hubDebug: true },
    );
    expect(marked.ok).toBe(false);
  });
});

describe('debug lines', () => {
  it('are the markers, the imports and the devices line, and nothing else', () => {
    expect(isDebugLine("    _mp_dbg(3, globals(), 'count')")).toBe(true);
    expect(isDebugLine('from _mp_dbg import _mp_dbg, _mp_dbg_devices')).toBe(true);
    expect(isDebugLine("_mp_dbg_devices(hub, (arm,), (('D', eye, 'c'),))")).toBe(true);
    expect(isDebugLine("print('_mp_dbg(1)')")).toBe(false);
    expect(isDebugLine('x = _mp_dbg(1)')).toBe(false);
    expect(hasDebugCode("print('_mp_dbg')")).toBe(true);
    expect(hasDebugCode('my_mp_dbg = 1')).toBe(false);
  });

  it('map a line of the debug copy, as an error reports it, to the plain file’s line', async () => {
    const program = openProgram([
      {
        name: 'main',
        program: [
          { type: 'mp_print', id: 'one', inputs: { VALUE: num(1) } },
          { type: 'mp_print', id: 'two', inputs: { VALUE: num(2) } },
        ],
      },
    ]);
    const generated = generateTabs(program, { steps: true });
    const copy = hubDebugCopy(generated)!;
    const debug = copy.files[0]!.code.split('\n');
    const plain = generated.files[0]!.code.split('\n');
    for (const [i, line] of debug.entries()) {
      if (isDebugLine(line)) continue;
      expect(plain[plainLineOfDebug(copy, 'main.py', i + 1) - 1]).toBe(line);
    }
    expect(plainLineOfDebug(copy, DEBUG_FILE, 12)).toBe(12);
  });
});
