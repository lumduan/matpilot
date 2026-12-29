import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { hubDebugCopy, plainLineOfDebug } from '../debug/copy';
import { EN } from '../i18n/en';
import { TH } from '../i18n/th';
import { addToList, itemOf, takeOut } from '../learn/blocks';
import { plainNamer, say } from '../learn/said';
import { runFilesOnTestMat } from '../sim/expect-runs';
import type { SimEnd } from '../sim/runner';
import { FUNCTION_BLOCKS } from './functions';
import { generateTabs, type GenerateOptions } from './generator';
import { MESSAGE_BLOCKS, TASKS_BLOCK } from './names';
import { registerBlocks } from './register';
import {
  HUB_LEFT,
  asStatements,
  disposeOpened,
  num,
  openProgram,
  statementBlocks,
  toolboxGroups,
  whenHat,
  type State,
  type TabSpec,
} from './test-programs';
import { blockAtLine, blockOfTrace, hubError, whyKind, whySaid, whyStopped } from './why-stopped';

beforeAll(() => registerBlocks());
afterEach(() => disposeOpened());

const X = { name: 'x', id: 'x' };
const get: State = { type: 'variables_get', fields: { VAR: { id: 'x' } } };
const text = (words: string): State => ({ type: 'text', fields: { TEXT: words } });
const number = (value: number): State => ({ type: 'math_number', fields: { NUM: value } });
const set = (value: State): State => ({
  type: 'variables_set',
  fields: { VAR: { id: 'x' } },
  inputs: { VALUE: { block: value } },
});
const print = (value: State, id = 'here'): State => ({
  type: 'mp_print',
  id,
  inputs: { VALUE: { block: value } },
});
const two = (type: string, a: string, b: string, op?: string) => (first: State, second: State) => ({
  type,
  ...(op ? { fields: { OP: op } } : {}),
  inputs: { [a]: { block: first }, [b]: { block: second } },
});
const divide = two('math_arithmetic', 'A', 'B', 'DIVIDE');
const minus = two('math_arithmetic', 'A', 'B', 'MINUS');
const by0 = (id = 'here') => print(divide(number(10), number(0)), id);
const repeat = (times: State, block?: State, id = 'loop'): State => ({
  type: 'controls_repeat_ext',
  id,
  inputs: { TIMES: { block: times }, ...(block ? { DO: { block } } : {}) },
});
const define = (name: string, body: State, id = 'mine'): State => ({
  type: FUNCTION_BLOCKS.define,
  id,
  x: 0,
  y: 900,
  fields: { NAME: name },
  extraState: { inputs: [] },
  inputs: { DO: { block: body } },
});
const call = (name: string, functionId = 'mine'): State => ({
  type: FUNCTION_BLOCKS.call,
  id: 'call',
  fields: { FUNC: functionId },
  extraState: { name, inputs: [] },
});

const made = (specs: TabSpec[], options: Partial<GenerateOptions> = {}) =>
  generateTabs(openProgram(specs), { ...options, steps: true });
const bare = (program: State[], blocks: State[] = []): TabSpec[] => [
  { name: 'main', program, blocks, variables: [X], bare: true },
];
type Made = ReturnType<typeof made>;

/** The 1-based lines of a file that contain `part`. */
const linesWith = (program: Made, part: string, file = 'main.py') =>
  program.files
    .find((each) => each.name === file)!
    .code.split('\n')
    .flatMap((line, index) => (line.includes(part) ? [index + 1] : []));
const at = (program: Made, part: string, file = 'main.py') => {
  const [line] = linesWith(program, part, file);
  expect(line, part).toBeDefined();
  return blockAtLine(program.stepped!, file, line!)?.blockId ?? null;
};

describe('the block a line of the plain Python belongs to', () => {
  it('is a block of the stack, for every toolbox block’s lines, and its own for the first', () => {
    let tried = 0;
    for (const group of toolboxGroups()) {
      for (const state of asStatements(group)) {
        for (const options of [{}, { runTask: true }]) {
          const tabs = openProgram([
            {
              name: 'main',
              program: [
                print(text('<before>'), 'before'),
                { ...state, id: 'asked' },
                print(text('<after>'), 'after'),
              ],
            },
          ]);
          const program = generateTabs(tabs, { ...options, steps: true });
          expect(program.stepped, String(state.type)).toBeTruthy();
          const code = program.files[0]!.code.split('\n');
          const [before] = linesWith(program, "print('<before>')") as [number];
          const [after] = linesWith(program, "print('<after>')") as [number];
          expect(before, String(state.type)).toBeGreaterThan(0);
          expect(after, String(state.type)).toBeGreaterThan(before);
          const own = new Set(
            statementBlocks(tabs)
              .map((block) => block.id)
              .filter((id) => !['before', 'after'].includes(id)),
          );
          const lines = code.slice(before, after - 1);
          const name = `${String(state.type)}\n${lines.join('\n')}`;
          lines.forEach((line, index) => {
            if (line.trim() === '' || line.trim().startsWith('#')) return;
            const found = blockAtLine(program.stepped!, 'main.py', before + index + 1)?.blockId;
            expect(found, `${name}\n→ ${line}`).toBeDefined();
            expect(own.has(found!), `${name}\n→ ${line}`).toBe(true);
            if (index === 0) expect(found, name).toBe('asked');
            tried += 1;
          });
          expect(at(program, "print('<before>')"), name).toBe('before');
          expect(at(program, "print('<after>')"), name).toBe('after');
          disposeOpened();
        }
      }
    }
    expect(tried).toBeGreaterThan(150);
  });

  it('is the “if” for its elif, the loop for its own line, and the block after them for its own', () => {
    const program = made(
      bare([
        {
          type: 'controls_if',
          id: 'if',
          extraState: { elseIfCount: 1, hasElse: true },
          inputs: {
            IF0: { block: { type: 'logic_boolean', fields: { BOOL: 'FALSE' } } },
            DO0: { block: print(text('in if'), 'in-if') },
            IF1: { block: { type: 'logic_boolean', fields: { BOOL: 'TRUE' } } },
            DO1: { block: print(text('in elif'), 'in-elif') },
            ELSE: { block: print(text('in else'), 'in-else') },
          },
        },
        repeat(number(3), print(text('in loop'), 'in-loop')),
        print(text('last'), 'last'),
      ]),
    );
    expect(at(program, 'if False')).toBe('if');
    expect(at(program, 'elif True')).toBe('if');
    expect(at(program, 'in if')).toBe('in-if');
    expect(at(program, 'in elif')).toBe('in-elif');
    expect(at(program, 'in else')).toBe('in-else');
    expect(at(program, 'in range(')).toBe('loop');
    expect(at(program, 'in loop')).toBe('in-loop');
    expect(at(program, 'last')).toBe('last');
  });

  it('is the “when” block for its question, and the block of your own for its function', () => {
    const program = made(
      bare(
        [call('dance')],
        [
          { ...whenHat(HUB_LEFT, [print(text('pressed'), 'in-when')]), id: 'when' },
          define('dance', {
            ...print(text('dancing'), 'in-dance'),
            next: { block: { type: 'mp_wait_seconds', inputs: { SECONDS: num(1) } } },
          }),
        ],
      ),
    );
    expect(at(program, 'pressed()')).toBe('when');
    expect(at(program, "print('pressed')")).toBe('in-when');
    expect(at(program, "print('dancing')")).toBe('in-dance');
    expect(at(program, 'def dance')).toBe('mine');
    expect(at(program, 'await dance()')).toBe('call');
  });

  it('is none for Config, Setup, the helpers and the stops in “finally”', () => {
    const program = made([
      {
        name: 'main',
        program: [
          {
            type: 'mp_move_start_steering',
            id: 'steer',
            inputs: { STEERING: num(30) },
          },
        ],
      },
    ]);
    expect(at(program, 'drive_with_steering(30)')).toBe('steer');
    for (const part of [
      'ARM_PORT = Port.C',
      'arm = Motor(',
      '= DriveBase(',
      'steering = max(',
      'arm.stop()',
      'robot.stop()',
    ]) {
      expect(at(program, part), part).toBeNull();
    }
    expect(blockAtLine(program.stepped!, 'main.py', 9999)).toBeNull();
    expect(blockAtLine(program.stepped!, 'other.py', 1)).toBeNull();
  });

  it('finds blocks in the file of another tab', () => {
    const program = made([
      { name: 'main', program: [call('dance')], bare: true },
      { name: 'moves', blocks: [define('dance', print(text('dancing'), 'in-dance'))], bare: true },
    ]);
    const [line] = linesWith(program, "print('dancing')", 'moves.py');
    expect(blockAtLine(program.stepped!, 'moves.py', line!)).toMatchObject({
      tabId: 'tab-moves',
      blockId: 'in-dance',
    });
  });
});

/** Runs a program and gives its error, the block found for it, and the words. */
async function stopped(specs: TabSpec[], options: Partial<GenerateOptions> = {}) {
  const program = made(specs, options);
  expect(program.problems).toEqual([]);
  const result = await runFilesOnTestMat(program.files);
  expect(result.end.reason).toBe('error');
  const end = result.end as Extract<SimEnd, { reason: 'error' }>;
  const trace = result.trace ?? [];
  // The marked copy ends with the same error at the same block (Step by step, ADR 0028).
  const block = blockOfTrace(program, trace);
  return {
    message: end.message,
    block: block?.blockId ?? null,
    kind: whyStopped(end.message, trace, program.files)?.kind ?? null,
  };
}

describe('the errors the blocks really give, in the simulation', () => {
  const word = set(text('abc'));
  const last: State = { type: MESSAGE_BLOCKS.last };
  const random = (from: number, to: number): State => ({
    type: 'math_random_int',
    inputs: { FROM: num(from), TO: num(to) },
  });
  const CASES: Record<string, { kind: string; program: State[]; blocks?: State[] }> = {
    'a number divided by 0': { kind: 'zero', program: [by0()] },
    'the remainder of dividing by 0': {
      kind: 'zero',
      program: [print({ type: 'math_modulo', inputs: { DIVIDEND: num(10), DIVISOR: num(0) } })],
    },
    'a word less 1': { kind: 'number', program: [word, print(minus(get, number(1)))] },
    'a word below 5': {
      kind: 'number',
      program: [word, print(two('logic_compare', 'A', 'B', 'LT')(get, number(5)))],
    },
    'a word changed by 1': {
      kind: 'number',
      program: [
        word,
        {
          type: 'math_change',
          id: 'here',
          fields: { VAR: { id: 'x' } },
          inputs: { DELTA: num(1) },
        },
      ],
    },
    'a word rounded': {
      kind: 'number',
      program: [
        word,
        print({ type: 'math_round', fields: { OP: 'ROUND' }, inputs: { NUM: { block: get } } }),
      ],
    },
    'the remainder of a word': {
      kind: 'number',
      program: [
        word,
        print({ type: 'math_modulo', inputs: { DIVIDEND: { block: get }, DIVISOR: num(3) } }),
      ],
    },
    'repeat a word times': { kind: 'number', program: [word, repeat(get, undefined, 'here')] },
    'steering by a word, in a helper': {
      kind: 'number',
      program: [
        word,
        { type: 'mp_move_start_steering', id: 'here', inputs: { STEERING: { block: get } } },
      ],
    },
    'a colour less 1': {
      kind: 'number',
      program: [
        set({ type: 'mp_sensor_color', fields: { PORT: 'C' } }),
        print(minus(get, number(1))),
      ],
    },
    'the last message less 1, before one has come': {
      kind: 'nothing',
      program: [print(minus(last, number(1)))],
    },
    'a random number from 10 to 1': { kind: 'order', program: [print(random(10, 1))] },
    'a random number from 1 to 2.5': { kind: 'whole', program: [print(random(1, 2.5))] },
    'a message that is too long': {
      kind: 'long',
      program: [
        set(text('one two three four five six seven')),
        { type: MESSAGE_BLOCKS.send, id: 'here', inputs: { MESSAGE: { block: get } } },
      ],
    },
    'a message that is a colour': {
      kind: 'carry',
      program: [
        set({ type: 'mp_sensor_color', fields: { PORT: 'C' } }),
        { type: MESSAGE_BLOCKS.send, id: 'here', inputs: { MESSAGE: { block: get } } },
      ],
    },
    'a word that doubles in a loop': {
      kind: 'memory',
      program: [
        set(text('abcdefghijklmnopqrstuvwxyz')),
        repeat(number(40), {
          ...set({
            type: 'text_join',
            extraState: { itemCount: 2 },
            inputs: { ADD0: { block: get }, ADD1: { block: get } },
          }),
          id: 'here',
        }),
      ],
    },
    'a block of your own that runs itself': {
      kind: 'itself',
      program: [call('dance')],
      blocks: [define('dance', { ...call('dance'), id: 'here' })],
    },
  };
  for (const [name, { kind, program, blocks }] of Object.entries(CASES)) {
    it(`${name}: ${kind}, at its block`, async () => {
      const found = await stopped(bare(program, blocks));
      expect(found, found.message).toMatchObject({ kind, block: 'here' });
    });
  }

  it('are never in words that hold a name Python writes another way: a page can show them', async () => {
    // Python's errors speak of values and their kinds, not of the names the values have.
    for (const { program, blocks } of Object.values(CASES)) {
      const [main] = bare(program, blocks);
      const found = await stopped([{ ...main!, variables: [{ ...X, name: 'ระยะ' }] }]);
      expect(found.message).not.toMatch(/_E0_|ระยะ/);
      expect(found.block).toBe('here');
    }
  });

  it('finds the list block that could not do what it was told, and says one thing to try', async () => {
    const [added, taken] = [addToList('route', 90), takeOut('route', 'LAST')].map(
      (state) => state as unknown as State,
    ) as [State, State];
    const item = (place: number) => print(itemOf('route', place) as unknown as State);
    for (const [program, reason, tryThis] of [
      [
        [added, item(7)],
        'The robot stopped. There is no item 7: the list has 1.',
        'The first is item 1, the last is item 1. Ask for one of these.',
      ],
      [
        [print(taken)],
        'The robot stopped. There is nothing to take out: the list is empty.',
        'Put something into the list first.',
      ],
    ] as [State[], string, string][]) {
      const found = await stopped(bare(program));
      expect(found, found.message).toMatchObject({ kind: 'list', block: 'here' });
      const why = whyStopped(found.message, [])!;
      expect([say(why.reason), say(why.tryThis)]).toEqual([reason, tryThis]);
    }
    // In a block of your own, called from another: the block inside it, not the call.
    const inside = await stopped(
      bare([call('dance')], [define('dance', { ...added, next: { block: item(7) } })]),
    );
    expect(inside).toMatchObject({ kind: 'list', block: 'here' });
  });

  it('finds the block in every part of a program: at the same time, when, a tab', async () => {
    const wait = { type: 'mp_wait_seconds', inputs: { SECONDS: num(1) } };
    expect(
      await stopped(
        bare([
          {
            type: TASKS_BLOCK,
            inputs: { DO0: { block: wait }, DO1: { block: by0() } },
          },
        ]),
      ),
    ).toMatchObject({ kind: 'zero', block: 'here' });
    const always: State = { type: 'logic_boolean', fields: { BOOL: 'TRUE' } };
    expect(await stopped(bare([wait], [whenHat(always, [by0()])]))).toMatchObject({
      kind: 'zero',
      block: 'here',
    });
    expect(
      await stopped([
        { name: 'main', program: [call('dance')], bare: true },
        { name: 'moves', blocks: [define('dance', by0())], bare: true },
      ]),
    ).toMatchObject({ kind: 'zero', block: 'here' });
  });
});

describe('the block of an error', () => {
  const program = () => made(bare([by0()]));
  const [file, code] = ['main.py', 'print(10 / 0)'];

  it('is asked of the line outside when the inner one is no block’s', () => {
    const steering = made([
      {
        name: 'main',
        program: [{ type: 'mp_move_start_steering', id: 'steer', inputs: { STEERING: num(30) } }],
      },
    ]);
    const trace = ['drive_with_steering(30)', 'steering = max('].map((part) => {
      const [line] = linesWith(steering, part);
      return { file, line: line!, code: steering.files[0]!.code.split('\n')[line! - 1]!.trim() };
    });
    expect(blockOfTrace(steering, trace)?.blockId).toBe('steer');
    expect(blockOfTrace(steering, trace.slice(1))).toBeNull();
  });

  it('is none when the program is not the one that ran, or has no marked copy', () => {
    const made = program();
    const [line] = linesWith(made, code);
    expect(blockOfTrace(made, [{ file, line: line!, code }])?.blockId).toBe('here');
    expect(blockOfTrace(made, [{ file, line: line!, code: 'print(10 / 2)' }])).toBeNull();
    expect(blockOfTrace(made, [{ file: 'other.py', line: 1, code: '' }])).toBeNull();
    expect(blockOfTrace(made, [])).toBeNull();
    expect(blockOfTrace({ files: made.files }, [{ file, line: line!, code }])).toBeNull();
  });
});

describe('an error the hub prints', () => {
  const FILES = [
    {
      name: 'main.py',
      code: [
        'LEFT_PORT = Port.A',
        'RIGHT_PORT = Port.B',
        'MOTOR_C_PORT = Port.C',
        'left = Motor(LEFT_PORT)',
        'right = Motor(RIGHT_PORT)',
        'robot = DriveBase(left, right, 56, 112)',
        'motor_c = Motor(MOTOR_C_PORT)',
        'try:',
        '    robot.straight(100)',
        '    motor_c.run_angle(500, 90)',
        'finally:',
        '    robot.stop()',
        '    motor_c.stop()',
        '',
      ].join('\n'),
    },
  ];
  // As MicroPython prints it (FW pybricks/util_pb/pb_error.c#L73-L79, cited in ./why-stopped.ts).
  const enodev = (line: number) => [
    'Traceback (most recent call last):',
    `  File "main.py", line ${line}, in <module>`,
    'OSError: [Errno 19] ENODEV: ',
    '',
    'A sensor or motor is not connected to the specified port:',
    '--> Check the line in your script that matches',
    "    the line number given in the 'Traceback' above.",
  ];
  const words = (line: number) => {
    const error = hubError(['hello', ...enodev(line)], FILES)!;
    expect(error.message).toBe('OSError: [Errno 19] ENODEV:');
    const why = whyStopped(error.message, error.trace, FILES)!;
    return [why.kind, say(why.reason), say(why.tryThis)];
  };

  it('names the port with nothing in it as the program starts', () => {
    expect(words(7)).toEqual([
      'empty',
      'The robot stopped because port C needs a motor, and there is none.',
      'Plug a motor into port C, then run again.',
    ]);
  });

  it('names the port of a motor whose cable came out, from a block or from its stop', () => {
    for (const line of [10, 13]) {
      expect(words(line)).toEqual([
        'lost',
        'The robot stopped because a motor on port C is not plugged in any more.',
        'Push the plug in until it clicks, then run again.',
      ]);
    }
    expect(words(9)[1]).toBe(
      'The robot stopped because something is not plugged in any more. Look at ports A, B.',
    );
    // A line that names no device: no port is guessed.
    expect(words(8)[1]).toBe('The robot stopped because a motor or a sensor is not plugged in.');
  });

  it('is none when the program ended, or was stopped with Stop or the hub’s button', () => {
    expect(hubError(['hello'], FILES)).toBeNull();
    expect(hubError(['The program was stopped (SystemExit).'], FILES)).toBeNull();
    // Its last line has not come yet.
    expect(hubError(enodev(7).slice(0, 2), FILES)).toBeNull();
  });

  it('is found at its block in Debug’s copy of the program too', () => {
    const program = made(bare([print(text('one'), 'first'), by0()]));
    const copy = hubDebugCopy(program)!;
    const sent = copy.files[0]!.code.split('\n');
    const line = sent.findIndex((each) => each.includes('print(10 / 0)')) + 1;
    expect(line).not.toBe(linesWith(program, 'print(10 / 0)')[0]);
    const error = hubError(
      [
        'Traceback (most recent call last):',
        `  File "main.py", line ${line}, in <module>`,
        'ZeroDivisionError: divide by zero',
      ],
      program.files,
      (file, at) => plainLineOfDebug(copy, file, at),
    )!;
    expect(blockOfTrace(program, error.trace)?.blockId).toBe('here');
  });
});

describe('the words', () => {
  // The errors only the hub raises, and what each line was (cited in ./why-stopped.ts).
  it('knows what only the hub says, by the line it came from', () => {
    const invalid = 'ValueError: Invalid argument';
    expect(whyKind(invalid, "hub.display.text('สวัสดี')")).toBe('letters');
    expect(whyKind(invalid, 'robot.straight(99999999)')).toBe('far');
    expect(whyKind(invalid, 'motor_c.run_angle(1, 99999)')).toBe('far');
    expect(whyKind(invalid, 'something(1)')).toBeNull();
    expect(whyKind('OverflowError: small int overflow', 'x = x * 2')).toBe('big');
    expect(whyKind('OverflowError: integers are limited to 32 bits', '')).toBe('big');
    expect(whyKind('OSError: [Errno 19] ENODEV:', '')).toBe('lost');
  });

  it('has none for an error it does not know', () => {
    for (const message of [
      "NameError: name 'y' isn't defined",
      'OSError: [Errno 110] ETIMEDOUT',
      'RuntimeError: This can only be called before multitasking starts.',
      "TypeError: 'int' object isn't callable",
      "TypeError: can't convert int to Color",
      'ValueError: ',
      'ValueError: no item 5 in the list',
      '',
    ]) {
      expect(whyStopped(message, []), message).toBeNull();
    }
  });

  it('says why and one thing to try, in both languages, with no slot left open', () => {
    const kinds = Object.keys(EN)
      .map((key) => /^why\.(\w+)\.try$/.exec(key)?.[1])
      .filter((kind): kind is string => kind !== undefined);
    expect(kinds).toHaveLength(14);
    const errors: [string, string][] = [
      ['ZeroDivisionError: divide by zero', ''],
      ["TypeError: can't convert str to int", ''],
      ["TypeError: unsupported types for __sub__: 'NoneType', 'int'", ''],
      ["TypeError: can't convert float to int", ''],
      ['ValueError:', 'print(random.randint(10, 1))'],
      ['ValueError: Invalid argument', 'robot.straight(1)'],
      ['ValueError: Invalid argument', 'hub.display.text(x)'],
      ['ValueError: payload limited to 26 bytes', ''],
      ['TypeError: must be True, False, int, float, str or bytes', ''],
      ['MemoryError: memory allocation failed, allocating 99 bytes', ''],
      ['RuntimeError: maximum recursion depth exceeded', ''],
      ['OverflowError: small int overflow', ''],
      ['OSError: [Errno 19] ENODEV:', 'eye = ColorSensor(EYE_PORT)'],
      ['OSError: [Errno 19] ENODEV:', 'print(eye.color())'],
    ];
    const files = [{ name: 'main.py', code: 'EYE_PORT = Port.D\neye = ColorSensor(EYE_PORT)\n' }];
    const said = errors.map(([message, code]) => {
      const why = whyStopped(message, [{ file: 'main.py', line: 1, code }], files)!;
      expect(why, message).not.toBeNull();
      for (const locale of ['en', 'th'] as const) {
        const words = say(whySaid(why), plainNamer(locale));
        expect(words, message).not.toMatch(/[{}]/);
        expect(words.startsWith(locale === 'en' ? 'The robot stopped' : 'หุ่นหยุด'), words).toBe(true);
      }
      return why.kind;
    });
    expect([...said].sort()).toEqual([...kinds].sort());
    expect(TH['why.zero']).not.toBe(EN['why.zero']);
  });
});
