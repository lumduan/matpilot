/**
 * "until the first one finishes" and blocks of your own (ADR 0025, D4 as amended 2026-12-23): a
 * place cut short stops the motors of the blocks of your own it calls too, however deep, in any
 * tab, and no motor that nothing in the place moves. Before, only the place's own blocks counted,
 * so a "start moving" inside a block of your own drove on after the cut.
 */
import * as Blockly from 'blockly/core';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { compilePython } from '@/lib/pybricks/compiler';
import { hubDebugCopy, withoutDebugLines } from '../debug/copy';
import { runFilesOnTestMat } from '../sim/expect-runs';
import type { SimResult } from '../sim/runner';
import { pythonForEditing, readTabPython } from './from-python/tab';
import { FUNCTION_BLOCKS } from './functions';
import { generateTabs, type GeneratedProgram } from './generator';
import { DEVICES } from './pybricks';
import { registerBlocks } from './register';
import { withoutStepMarkers } from './steps';
import { TASKS_BLOCK } from './tasks';
import {
  HUB_LEFT,
  asStatements,
  chain,
  disposeOpened,
  inIf,
  num,
  openProgram,
  toolboxGroups,
  whenHat,
  type State,
  type TabSpec,
} from './test-programs';

const place = (blocks: State[]) => ({ block: chain(blocks) });

/** "at the same time, until the first one finishes" (or "wait for all") with these places. */
const together = (places: State[][], mode: 'ALL' | 'RACE' = 'RACE'): State => ({
  type: TASKS_BLOCK,
  fields: { MODE: mode },
  extraState: { parts: places.length },
  inputs: Object.fromEntries(places.map((blocks, index) => [`DO${index}`, place(blocks)])),
});

/** "define ⟨name⟩", whose id is its name. */
const define = (name: string, blocks: State[], y = 300): State => ({
  type: FUNCTION_BLOCKS.define,
  id: name,
  x: 0,
  y,
  fields: { NAME: name },
  ...(blocks.length > 0 ? { inputs: { DO: place(blocks) } } : {}),
});
const call = (name: string): State => ({
  type: FUNCTION_BLOCKS.call,
  fields: { FUNC: name },
  extraState: { name, inputs: [] },
});

const START_MOVING: State = { type: 'mp_move_start', fields: { DIRECTION: 'FORWARD' } };
const setSpeed = (percent: number): State => ({
  type: 'mp_move_speed',
  inputs: { SPEED: num(percent) },
});
const startMotor = (port: string): State => ({
  type: 'mp_motor_start',
  fields: { PORT: port, DIRECTION: 'CLOCKWISE' },
});
/** The motor “arm” on port C, in the "set up" block; every tab has its variable. */
const ARM: State = { name: 'arm', id: 'd-arm', type: 'Motor' };
const ARM_SETUP: State = {
  type: 'mp_setup',
  x: 400,
  y: 0,
  inputs: {
    DEVICES: {
      block: { type: DEVICES.Motor.setupBlock, fields: { VAR: { id: 'd-arm' }, PORT: 'C' } },
    },
  },
};
/** "run arm at 200 °/s". */
const RUN_ARM: State = {
  type: 'mp_motor_run',
  fields: { MOTOR: { id: 'd-arm' } },
  inputs: { SPEED: num(200) },
};
const waitSeconds = (seconds: number): State => ({
  type: 'mp_wait_seconds',
  inputs: { SECONDS: num(seconds) },
});
const forever = (blocks: State[]): State => ({ type: 'mp_forever', inputs: { DO: place(blocks) } });
const print = (value: State): State => ({ type: 'mp_print', inputs: { VALUE: { block: value } } });
const say = (words: string): State => ({
  type: 'mp_print',
  inputs: { VALUE: { shadow: { type: 'text', fields: { TEXT: words } } } },
});

const generate = (specs: TabSpec[]): GeneratedProgram => generateTabs(openProgram(specs));

/** main with these blocks under "when the program starts", and these functions. */
const inMain = (program: State[], functions: State[] = [], bare = true): TabSpec => ({
  name: 'main',
  program,
  blocks: functions,
  bare,
});

/** What each place's `except GeneratorExit:` stops, by its function's name, in every file. */
function stopsOf(made: GeneratedProgram): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const file of made.files) {
    let part: string | null = null;
    let handling = false;
    for (const line of file.code.split('\n')) {
      const def = /^\s*async def (part_\d+)\(/.exec(line);
      if (def) {
        part = def[1]!;
        out[part] = [];
        handling = false;
      } else if (/^\s*except GeneratorExit:$/.test(line)) handling = true;
      else if (handling && line.trim() === 'raise') handling = false;
      else if (handling && part) out[part]!.push(line.trim());
    }
  }
  return out;
}

async function expectCompiles(made: GeneratedProgram) {
  for (const file of made.files) {
    const outcome = await compilePython(file.code, { sourceName: file.name });
    expect(
      outcome.ok,
      outcome.ok
        ? ''
        : `${file.name}: ${outcome.error.message} (line ${outcome.error.line})\n${file.code}`,
    ).toBe(true);
  }
}

/** The robot's way, in mm, from the moment the program printed “cut” to the end of the run. */
function drivenAfterCut(result: SimResult): number {
  expect(result.end).toEqual({ reason: 'finished' });
  const cut = result.events.find((event) => event.kind === 'print' && event.text === 'cut');
  expect(cut, 'the program went on below the block').toBeDefined();
  const frames = result.frames.filter((frame) => frame.t >= cut!.t);
  let mm = 0;
  for (const [index, frame] of frames.entries()) {
    const before = frames[index - 1];
    if (!before) continue;
    mm += Math.hypot(frame.pose.xMm - before.pose.xMm, frame.pose.yMm - before.pose.yMm);
  }
  return mm;
}

const runAll = (made: GeneratedProgram) =>
  runFilesOnTestMat(made.files.map((file) => ({ name: file.name, code: file.code })));

/** After the block: it says “cut”, then nothing moves the robot for 2 seconds. */
const AFTER_CUT = [say('cut'), waitSeconds(2)];
/** One place waits a second; the other does these blocks, then waits for ever. */
const cutAfterASecond = (blocks: State[]) =>
  together([[waitSeconds(1)], [...blocks, forever([waitSeconds(0.1)])]]);

beforeAll(() => registerBlocks());

beforeEach(() => {
  // The compiler's Emscripten loader reads the .wasm from disk only when fetch is absent.
  vi.stubGlobal('fetch', undefined);
});

afterEach(() => disposeOpened());

describe('a place cut short that calls a block of your own (D4)', () => {
  const programs: [string, TabSpec[]][] = [
    ['in the place itself', [inMain([cutAfterASecond([START_MOVING]), ...AFTER_CUT])]],
    [
      'in a block of your own',
      [inMain([cutAfterASecond([call('go')]), ...AFTER_CUT], [define('go', [START_MOVING])])],
    ],
    [
      'in one called by another',
      [
        inMain(
          [cutAfterASecond([call('outer')]), ...AFTER_CUT],
          [
            define('outer', [call('middle')]),
            define('middle', [say('on the way'), call('go')], 500),
            define('go', [START_MOVING], 700),
          ],
        ),
      ],
    ],
    [
      'in one of another tab, which calls one of a third',
      [
        inMain([cutAfterASecond([call('outer')]), ...AFTER_CUT]),
        { name: 'moves', blocks: [define('outer', [call('go')])], bare: true },
        { name: 'wheels', blocks: [define('go', [START_MOVING])], bare: true },
      ],
    ],
    [
      'in a “when” block’s place',
      [
        inMain(
          [waitSeconds(4)],
          [
            whenHat({ type: 'logic_boolean', fields: { BOOL: 'TRUE' } }, [
              cutAfterASecond([call('go')]),
              ...AFTER_CUT,
            ]),
            define('go', [START_MOVING], 900),
          ],
        ),
      ],
    ],
    [
      'in a place of a block of your own',
      [
        inMain(
          [call('race'), ...AFTER_CUT],
          [define('race', [cutAfterASecond([call('go')])]), define('go', [START_MOVING], 700)],
        ),
      ],
    ],
  ];

  it.each(programs)('stops the robot that “start moving” started: %s', async (_where, specs) => {
    const made = generate(specs);
    expect(made.problems).toEqual([]);
    expect(stopsOf(made).part_2).toEqual(['robot.stop()']);
    await expectCompiles(made);
    // Before 2026-12-23: 390 mm in the 2 seconds, in every case but the first.
    expect(drivenAfterCut(await runAll(made))).toBeLessThan(5);
  });

  it('stops motors by port and motors of the “set up” block, from any tab', async () => {
    const made = generate([
      {
        ...inMain(
          [cutAfterASecond([call('grip'), call('lift'), START_MOVING]), ...AFTER_CUT],
          [ARM_SETUP, define('grip', [startMotor('E')])],
        ),
        variables: [ARM],
      },
      { name: 'arms', blocks: [define('lift', [RUN_ARM])], bare: true, variables: [ARM] },
    ]);
    expect(made.problems).toEqual([]);
    // Its own blocks' motors first, then what its calls move; the names come from setup.py.
    expect(stopsOf(made).part_2).toEqual(['robot.stop()', 'motor_e.stop()', 'arm.stop()']);
    expect(made.code).toMatch(/^from setup import arm, .*motor_e, .*robot/m);
    await expectCompiles(made);
    expect(drivenAfterCut(await runAll(made))).toBeLessThan(5);
  });

  it('goes through blocks of your own that call themselves or each other once', async () => {
    const made = generate([
      inMain(
        [cutAfterASecond([call('ping')]), ...AFTER_CUT],
        [
          define('ping', [startMotor('E'), waitSeconds(0.2), call('pong')]),
          define('pong', [START_MOVING, waitSeconds(0.2), call('ping'), call('pong')], 700),
        ],
      ),
    ]);
    expect(made.problems).toEqual([]);
    expect(stopsOf(made).part_2).toEqual(['robot.stop()', 'motor_e.stop()']);
    await expectCompiles(made);
    expect(drivenAfterCut(await runAll(made))).toBeLessThan(5);
  });

  it('does not count a block that is turned off, nor a “define” nothing calls', () => {
    const made = generate([
      inMain(
        [cutAfterASecond([call('beep')])],
        [
          define('beep', [
            { type: 'mp_sound_beep' },
            { ...START_MOVING, disabledReasons: ['MANUALLY_DISABLED'] },
            { ...call('go'), disabledReasons: ['MANUALLY_DISABLED'] },
          ]),
          define('go', [START_MOVING], 700),
        ],
      ),
    ]);
    expect(made.problems).toEqual([]);
    expect(stopsOf(made).part_2).toEqual([]);
  });
});

describe('a place cut short leaves the other motors alone (D4)', () => {
  it('stops only what each place moves, and nothing with “wait for all”', () => {
    const functions = [
      define('go', [START_MOVING]),
      define('grip', [startMotor('E')], 500),
      define('both', [call('go'), call('grip')], 700),
    ];
    const places = [[call('go')], [call('grip'), waitSeconds(1)], [call('both')], [waitSeconds(1)]];
    expect(stopsOf(generate([inMain([together(places)], functions)]))).toEqual({
      part_1: ['robot.stop()'],
      part_2: ['motor_e.stop()'],
      part_3: ['robot.stop()', 'motor_e.stop()'],
      part_4: [],
    });
    const all = generate([inMain([together(places, 'ALL')], functions)]);
    expect(all.code).not.toContain('GeneratorExit');
  });

  it('keeps the robot driving in the place around it, and in the one that finished', async () => {
    // The outer place drives through a block of your own; inside the other place, a race cuts
    // short the claw's motor. The robot drives on until the outer places are done.
    const made = generate([
      inMain(
        [
          together(
            [
              [call('go'), waitSeconds(3)],
              [cutAfterASecond([call('grip')]), ...AFTER_CUT],
            ],
            'ALL',
          ),
        ],
        [define('go', [START_MOVING]), define('grip', [startMotor('E')], 500)],
      ),
    ]);
    expect(Object.values(stopsOf(made)).flat()).toEqual(['motor_e.stop()']);
    expect(drivenAfterCut(await runAll(made))).toBeGreaterThan(300);
    // The place that finished first started the robot: “start moving” goes on below the block.
    const winner = generate([
      inMain(
        [together([[call('go'), waitSeconds(1)], [forever([call('grip')])]]), ...AFTER_CUT],
        [define('go', [START_MOVING]), define('grip', [startMotor('E'), waitSeconds(0.1)], 500)],
      ),
    ]);
    expect(stopsOf(winner)).toEqual({ part_1: ['robot.stop()'], part_2: ['motor_e.stop()'] });
    expect(drivenAfterCut(await runAll(winner))).toBeGreaterThan(300);
  });

  it('does not stop a robot or motor that a called block only reads or sets a speed for', async () => {
    const made = generate([
      {
        ...inMain(
          [together([[START_MOVING, waitSeconds(1)], [forever([call('watch')])]]), ...AFTER_CUT],
          [
            ARM_SETUP,
            define('watch', [
              setSpeed(40),
              { type: 'mp_motor_set_speed', fields: { PORT: 'E' }, inputs: { SPEED: num(30) } },
              print({ type: 'mp_motor_position', fields: { PORT: 'E' } }),
              print({ type: 'mp_move_stalled' }),
              print({ type: 'mp_motor_angle', fields: { MOTOR: { id: 'd-arm' } } }),
              waitSeconds(0.1),
            ]),
          ],
        ),
        variables: [ARM],
      },
    ]);
    expect(made.problems).toEqual([]);
    expect(stopsOf(made)).toEqual({ part_1: ['robot.stop()'], part_2: [] });
    expect(drivenAfterCut(await runAll(made))).toBeGreaterThan(300);
  });

  it('leaves out a set-up motor whose name an input of the block of your own hides', async () => {
    const race: State = {
      ...define('race', [cutAfterASecond([call('lift')])]),
      extraState: { inputs: [{ id: 'race-arm', name: 'arm' }] },
    };
    const made = generate([
      { ...inMain([], [ARM_SETUP, race, define('lift', [RUN_ARM], 700)]), variables: [ARM] },
    ]);
    expect(made.problems).toEqual([]);
    // `arm.stop()` there would ask the input, a number, to stop.
    expect(stopsOf(made).part_2).toEqual([]);
    await expectCompiles(made);
  });
});

describe('every toolbox block, called from a place cut short (D4)', () => {
  /** Blocks that read a motor or the robot, or only set a speed: nothing of theirs to stop. */
  const NOTHING_TO_STOP = new Set([
    'mp_motor_angle',
    'mp_motor_speed',
    'mp_motor_position',
    'mp_motor_stalled',
    'mp_motor_set_speed',
    'mp_move_stalled',
    'mp_move_speed',
    'mp_nav_where',
  ]);

  it('stops the same motors as in the place itself', () => {
    let moving = 0;
    for (const group of toolboxGroups()) {
      for (const block of asStatements(group)) {
        // Alone in its place: some are a small stack, whose own next block must stay.
        const cut = (only: State) => [together([[waitSeconds(1)], [only]])];
        const itself = generate([{ name: 'main', program: cut(block) }]);
        const called = generate([
          {
            name: 'main',
            program: cut(call('mine')),
            blocks: [define('mine', [block])],
          },
        ]);
        const text = JSON.stringify(block);
        // The toolbox also has small stacks, such as “start moving, wait until it is stuck, stop”.
        const motion = [...text.matchAll(/"type":"(mp_(?:move|motor|nav)\w*)"/g)].map((m) => m[1]!);
        const nothing = motion.length > 0 && motion.every((type) => NOTHING_TO_STOP.has(type));
        const stops = stopsOf(itself).part_2!;
        expect(stopsOf(called).part_2, text).toEqual(nothing ? [] : stops);
        if (stops.length > 0 && !nothing) moving += 1;
        disposeOpened();
      }
    }
    expect(moving).toBeGreaterThan(25);
  });
});

describe('the Python of a place that calls a block of your own', () => {
  const program = () =>
    openProgram([
      inMain(
        [cutAfterASecond([call('outer'), inIf(call('grip'))]), ...AFTER_CUT],
        [
          whenHat(HUB_LEFT, [together([[call('grip')], [forever([call('outer')])]])]),
          define('grip', [startMotor('E')], 900),
        ],
      ),
      { name: 'moves', blocks: [define('outer', [call('go')])], bare: true },
      { name: 'wheels', blocks: [define('go', [START_MOVING])], bare: true },
    ]);

  it('reads back into the same blocks, in every tab', () => {
    const tabs = program();
    const before = generateTabs(tabs).files;
    expect(before[0]!.code).toContain('except GeneratorExit:');
    for (const tab of tabs) {
      const read = readTabPython(tabs, tab.id, pythonForEditing(tabs, tab.id).text);
      expect(read.problems, tab.name).toEqual([]);
      Blockly.Events.disable();
      try {
        Blockly.serialization.workspaces.load(read.state!, tab.workspace);
      } finally {
        Blockly.Events.enable();
      }
    }
    expect(generateTabs(tabs).files).toEqual(before);
  });

  it('is the marked copy’s and the hub’s debug copy’s, less their own lines', async () => {
    const made = generateTabs(program(), { steps: true });
    expect(made.problems).toEqual([]);
    expect(made.stepped).toBeDefined();
    const debug = hubDebugCopy(made)!;
    for (const [index, file] of made.files.entries()) {
      expect(withoutStepMarkers(made.stepped!.files[index]!.code)).toBe(file.code);
      expect(withoutDebugLines(debug.files[index]!.code)).toBe(file.code);
    }
    expect(stopsOf(made)).toEqual({
      part_1: [],
      part_2: ['robot.stop()', 'motor_e.stop()'],
      part_3: ['motor_e.stop()'],
      part_4: ['robot.stop()'],
    });
    await expectCompiles(made);
  });
});
