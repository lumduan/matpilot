/**
 * The list blocks (./lists.ts, ADR 0041): their Python, in one file and in a program of several
 * files; what they do when it runs (the simulation's MicroPython), also with two places at the same
 * time; the plain sentence and the stopped motors when a place is not there; the Python read back
 * into blocks; the Lists category; and the names a list may have.
 */
import * as Blockly from 'blockly/core';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { compilePython } from '@/lib/pybricks/compiler';
import { EN } from '../i18n/en';
import { TH } from '../i18n/th';
import { wordsFor } from '../i18n/words';
import {
  addToList,
  clearList,
  compare,
  forEachIn,
  howManyIn,
  itemOf,
  move,
  number,
  repeat,
  setItemOf,
  setNumber,
  setVariable,
  takeOut,
  turn,
  variable,
} from '../learn/blocks';
import type { BlockState } from '../learn/program';
import { plainNamer, say } from '../learn/said';
import { runFilesOnTestMat } from '../sim/expect-runs';
import { pythonForEditing, readTabPython } from './from-python/tab';
import { FUNCTION_BLOCKS } from './functions';
import { generateTabs, type GeneratedProgram } from './generator';
import { LIST_MAX, LIST_SENTENCES, listMistake, listMistakeIn } from './list-mistakes';
import { DEFAULT_LIST_NAME, LIST_CONTENTS, createList, listNameTaken, listsFlyout } from './lists';
import { LIST_BLOCKS, LIST_VARIABLE_TYPE } from './names';
import { registerBlocks } from './register';
import { SHARED_VARIABLE_TYPE, sharedNameTaken } from './shared';
import { MAIN_TAB_ID, type ProgramTab } from './tabs';
import { TASKS_BLOCK } from './tasks';
import { chain, disposeOpened, num, openProgram, type State, type TabSpec } from './test-programs';
import { whyStopped } from './why-stopped';

const print = (value: BlockState): BlockState => ({
  type: 'mp_print',
  inputs: { VALUE: { block: value } },
});
const word = (text: string): BlockState => ({ type: 'text', fields: { TEXT: text } });
const startMoving: BlockState = { type: 'mp_move_start', fields: { DIRECTION: 'FORWARD' } };
const route = (...turns: number[]) => turns.map((degrees) => addToList('route', degrees));

const program = (blocks: readonly BlockState[], more: Omit<TabSpec, 'name' | 'program'> = {}) =>
  openProgram([{ name: 'main', program: [...blocks] as unknown as State[], bare: true, ...more }]);

const made = (blocks: readonly BlockState[]) => generateTabs(program(blocks));

/** What the program printed, and how the run ended, on the test mat. */
async function run(generated: GeneratedProgram, timeLimitMs = 20_000) {
  expect(generated.problems).toEqual([]);
  for (const file of generated.files) {
    const outcome = await compilePython(file.code, { sourceName: file.name });
    expect(outcome.ok, outcome.ok ? '' : `${outcome.error.message}\n${file.code}`).toBe(true);
  }
  const result = await runFilesOnTestMat(
    generated.files.map(({ name, code }) => ({ name, code })),
    { timeLimitMs },
  );
  const printed = result.events.flatMap((event) => (event.kind === 'print' ? [event.text] : []));
  return { result, printed, end: result.end };
}

/** Reads every tab's Python back into blocks, then checks the program makes the same Python. */
function expectRoundTrip(tabs: ProgramTab[]) {
  const before = generateTabs(tabs).files;
  for (const tab of tabs) {
    const edit = pythonForEditing(tabs, tab.id);
    const read = readTabPython(tabs, tab.id, edit.text);
    expect(read.problems, `${tab.name}:\n${edit.text}`).toEqual([]);
    Blockly.serialization.workspaces.load(read.state!, tab.workspace);
  }
  expect(generateTabs(tabs).files).toEqual(before);
}

/** Main's Main section replaced by `body`, read into blocks. */
function read(tabs: ProgramTab[], body: string) {
  const edit = pythonForEditing(tabs, MAIN_TAB_ID);
  const [range] = edit.editable.slice(-1);
  const inside = body
    .split('\n')
    .map((line) => (line ? `    ${line}` : line))
    .join('\n');
  // Main is under try: when the program moves anything, else it is at the left edge.
  const indented = /\n {4}\S/.test(edit.text.slice(range!.from, range!.to));
  const text =
    edit.text.slice(0, range!.from) +
    `\n${indented ? inside : body}\n` +
    edit.text.slice(range!.to);
  return { ...readTabPython(tabs, MAIN_TAB_ID, text), text };
}

const problemsOf = (tabs: ProgramTab[], body: string) => {
  const out = read(tabs, body);
  return out.problems.map((each) => `${out.text.slice(each.from, each.to)} | ${each.message}`);
};

beforeAll(() => registerBlocks());

beforeEach(() => {
  // Blockly warns about blocks outside a stack; the tests look at the problems instead.
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  // The compiler's Emscripten loader reads the .wasm from disk only when fetch is absent.
  vi.stubGlobal('fetch', undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  disposeOpened();
});

describe('the list blocks’ Python', () => {
  it('starts each list empty, and calls helpers that count from 1', () => {
    const { files, problems } = made([
      ...route(90, -90),
      setItemOf('route', 2, 45),
      print(itemOf('route', 1)),
      print(howManyIn('route')),
      print(takeOut('route', 'FIRST')),
      print(takeOut('route', 'LAST')),
      forEachIn('route', 'item', [print(variable('item'))]),
      clearList('route'),
    ]);
    expect(problems).toEqual([]);
    expect(files).toHaveLength(1);
    const { code } = files[0]!;
    expect(code).toContain("LIST_MAX = 1000  # the most things one list holds: the hub's memory");
    expect(code).toContain('\nitem = 0\nroute = []\n');
    expect(code.slice(code.indexOf('# --- Main'))).toMatch(
      new RegExp(
        [
          'list_add\\(route, 90\\)',
          'list_add\\(route, -90\\)',
          'list_set\\(route, 2, 45\\)',
          'print\\(list_item\\(route, 1\\)\\)',
          'print\\(len\\(route\\)\\)',
          'print\\(list_take_first\\(route\\)\\)',
          'print\\(list_take_last\\(route\\)\\)',
          'for item in list\\(route\\):',
          '  print\\(item\\)',
          'route\\.clear\\(\\)',
        ].join('\\n\\s*'),
      ),
    );
  });

  it('has only the helpers its blocks use, and no limit where nothing is added', () => {
    const { code } = made([print(howManyIn('route')), clearList('route')]).files[0]!;
    expect(code).not.toContain('LIST_MAX');
    expect(code).not.toContain('def list_');
    const added = made(route(1)).files[0]!.code;
    expect(added.match(/^def list_\w+/gm)).toEqual(['def list_stop', 'def list_add']);
  });

  it('keeps each list in its own tab, and the helpers in setup.py, in a program of several', async () => {
    const callRemember: State = {
      type: FUNCTION_BLOCKS.call,
      fields: { FUNC: 'fn-remember' },
      extraState: { name: 'remember', inputs: [] },
    };
    const tabs = openProgram([
      {
        name: 'main',
        bare: true,
        program: [...route(1, 2), callRemember, callRemember, print(howManyIn('route'))] as State[],
      },
      {
        name: 'memory',
        blocks: [
          {
            type: FUNCTION_BLOCKS.define,
            id: 'fn-remember',
            fields: { NAME: 'remember' },
            inputs: {
              DO: {
                block: chain([
                  addToList('route', 7),
                  print(howManyIn('route')),
                ] as unknown as State[]),
              },
            },
          },
        ],
      },
    ]);
    const call = tabs[0]!.workspace.getBlocksByType(FUNCTION_BLOCKS.call, false);
    expect(call).toHaveLength(2);
    const generated = generateTabs(tabs);
    const code = (name: string) => generated.files.find((file) => file.name === name)?.code ?? '';
    expect(code('setup.py')).toContain('LIST_MAX = 1000');
    expect(code('setup.py')).toContain('def list_add(items, thing):');
    expect(code('main.py')).toContain('\nroute = []\n');
    expect(code('memory.py')).toContain('\nroute = []\n');
    // A list is changed, never replaced, so no function says `global`.
    expect(code('memory.py')).not.toContain('global');
    const { printed } = await run(generated);
    expect(printed).toEqual(['1', '2', '2']);
    expectRoundTrip(tabs);
  });

  it('reads back, in every shape a block can have', () => {
    expectRoundTrip(
      program([
        setNumber('n', 1),
        addToList('route', variable('n')),
        addToList('route', word('left')),
        addToList('route', itemOf('route', variable('n'))),
        addToList('route', { type: 'mp_color', fields: { COLOR: 'RED' } }),
        setItemOf('route', howManyIn('route'), takeOut('route', 'LAST')),
        forEachIn('route', 'item'),
        forEachIn('route', 'item', [
          forEachIn('places', 'other', [addToList('places', variable('other'))]),
          { type: 'controls_flow_statements', fields: { FLOW: 'BREAK' } },
        ]),
      ]),
    );
  });
});

describe('the list blocks, run', () => {
  it('keep things in order, counted from 1', async () => {
    const { printed, end } = await run(
      made([
        ...route(10, 20, 30),
        print(itemOf('route', 1)),
        print(itemOf('route', 3)),
        setItemOf('route', 2, 25),
        print(takeOut('route', 'FIRST')),
        print(takeOut('route', 'LAST')),
        print(howManyIn('route')),
        print(itemOf('route', 1)),
        clearList('route'),
        print(howManyIn('route')),
      ]),
    );
    expect(end).toEqual({ reason: 'finished' });
    expect(printed).toEqual(['10', '30', '10', '30', '1', '25', '0']);
  });

  it('go through the list once, also when the blocks inside change it', async () => {
    const { printed } = await run(
      made([
        ...route(1, 2, 3),
        forEachIn('route', 'item', [print(variable('item')), addToList('route', variable('item'))]),
        print(howManyIn('route')),
        // Going back: take the last out until nothing is left.
        {
          type: 'controls_whileUntil',
          fields: { MODE: 'UNTIL' },
          inputs: {
            BOOL: { block: compare(howManyIn('route'), number(3)) },
            DO: { block: print(takeOut('route', 'LAST')) },
          },
        },
      ]),
    );
    expect(printed).toEqual(['1', '2', '3', '6', '3', '2', '1']);
  });

  it('drive a route: the turns are in the list', async () => {
    const { result } = await run(
      made([
        ...route(90, 90),
        forEachIn('route', 'item', [
          move(100),
          { type: 'mp_move_turn', inputs: { ANGLE: { block: variable('item') } } },
        ]),
        move(50),
        turn(0),
      ]),
    );
    const pose = result.frames.at(-1)!.pose;
    // Out 100 mm, right 100 mm, and 50 mm back the way it came.
    expect(pose.xMm).toBeCloseTo(1050, -1);
    expect(pose.yMm).toBeCloseTo(400, -1);
  });

  it('remember where an arm was, and go through those places again', async () => {
    const goTo = (value: BlockState) => ({
      type: 'mp_motor_run_to',
      fields: { PORT: 'C' },
      inputs: { ANGLE: { block: value } },
    });
    const place: BlockState = { type: 'mp_motor_position', fields: { PORT: 'C' } };
    const remember = [40, 90, 15].flatMap((angle) => [
      goTo(number(angle)),
      addToList('places', place),
    ]);
    const { printed, end } = await run(
      made([
        ...remember,
        goTo(number(0)),
        forEachIn('places', 'item', [goTo(variable('item')), print(place)]),
      ]),
    );
    expect(end).toEqual({ reason: 'finished' });
    expect(printed.map(Number)).toHaveLength(3);
    [40, 90, 15].forEach((angle, i) => expect(Number(printed[i])).toBeCloseTo(angle, -1));
  });

  it('share one list between two places at the same time (ADR 0025)', async () => {
    const place = (value: number) => ({
      block: chain([
        repeat(20, [
          addToList('found', value),
          { type: 'mp_wait', inputs: { TIME: num(10) } } as BlockState,
        ]),
      ] as unknown as State[]),
    });
    const { printed, end } = await run(
      made([
        {
          type: TASKS_BLOCK,
          extraState: { parts: 2 },
          inputs: { DO0: place(1), DO1: place(2) },
        } as unknown as BlockState,
        print(howManyIn('found')),
      ]),
    );
    expect(end).toEqual({ reason: 'finished' });
    expect(printed).toEqual(['40']);
  });

  it('wait for what they are given, where the program runs with run_task', async () => {
    const generated = made([
      {
        type: TASKS_BLOCK,
        extraState: { parts: 2 },
        inputs: {
          DO0: {
            block: addToList('found', { type: 'mp_sensor_color', fields: { PORT: 'C' } }),
          },
          DO1: { block: forEachIn('found', 'item', [move(10)]) },
        },
      } as unknown as BlockState,
    ]);
    const { code } = generated.files[0]!;
    expect(code).toMatch(/list_add\(found, await \w+\.color\(\)\)/);
    expect(code).toContain('for item in list(found):');
    // The helpers themselves wait for nothing (D6).
    expect(code).toContain('\ndef list_add(items, thing):');
    expect(code).not.toContain('await list_');
    const outcome = await compilePython(code, { sourceName: 'main.py' });
    expect(outcome.ok).toBe(true);
  });

  it('show a list while the marked copy runs (ADR 0028), a long one by its end', async () => {
    const generated = generateTabs(
      program([...route(90, -90), repeat(20, [addToList('route', 5)]), print(howManyIn('route'))]),
      { steps: true },
    );
    const { files } = generated.stepped!;
    const result = await runFilesOnTestMat(files.map(({ name, code }) => ({ name, code })));
    const seen = result.steps!.flatMap((step) => {
      const value = step.variables?.route;
      return value === undefined ? [] : [value];
    });
    expect(seen.slice(0, 4)).toEqual(['[]', '[90]', '[90, -90]', '[90, -90, 5]']);
    expect(seen.at(-1)).toBe('[... 5, 5, 5, 5, 5] (22)');
  });
});

describe('a list that cannot do what it is told', () => {
  const cases: [string, readonly BlockState[], string][] = [
    [
      'a place after the last',
      [...route(1, 2, 3), print(itemOf('route', 7))],
      'There is no item 7: the list has 3.',
    ],
    ['place 0', [...route(1), print(itemOf('route', 0))], 'There is no item 0: the list has 1.'],
    [
      'a place below 0',
      [...route(1), print(itemOf('route', -1))],
      'There is no item -1: the list has 1.',
    ],
    [
      'half a place',
      [...route(1, 2), print(itemOf('route', 1.5))],
      'There is no item 1.5: the list has 2.',
    ],
    ['an empty list', [print(itemOf('route', 1))], 'There is no item 1: the list is empty.'],
    [
      'a word for a place',
      [...route(1), setVariable('n', word('two')), print(itemOf('route', variable('n')))],
      'There is no item two: the list has 1.',
    ],
    [
      'nothing at the place to change',
      [...route(1), setItemOf('route', 2, 5)],
      'There is no item 2: the list has 1.',
    ],
    [
      'nothing to take',
      [print(takeOut('route', 'FIRST'))],
      'There is nothing to take out: the list is empty.',
    ],
    [
      'nothing to take at the end',
      [...route(1), clearList('route'), print(takeOut('route', 'LAST'))],
      'There is nothing to take out: the list is empty.',
    ],
    [
      'one more than it holds',
      [repeat(LIST_MAX + 1, route(1))],
      'The list is full: it holds 1000 at most.',
    ],
  ];

  it.each(cases)('stops the program with a plain sentence: %s', async (_, blocks, sentence) => {
    const { printed, end } = await run(made([...blocks, print(word('not reached'))]));
    expect(printed).toEqual([sentence]);
    expect(end).toEqual({ reason: 'error', message: sentence, file: null, line: null });
  });

  it('stops the motors, as every end does', async () => {
    const { result, printed } = await run(
      made([
        startMoving,
        { type: 'mp_wait', inputs: { TIME: num(500) } } as BlockState,
        print(itemOf('route', 1)),
      ]),
    );
    expect(printed).toEqual(['There is no item 1: the list is empty.']);
    expect(result.timeMs).toBeLessThan(2000);
    expect(result.events.some((event) => event.kind === 'print')).toBe(true);
    const code = made([startMoving, print(itemOf('route', 1))]).files[0]!.code;
    expect(code).toMatch(/finally:\n(\s+.*\n)*\s+robot\.stop\(\)/);
  });

  it('stops the whole program from a place of “at the same time” too', async () => {
    const { printed, end } = await run(
      made([
        {
          type: TASKS_BLOCK,
          extraState: { parts: 2 },
          inputs: {
            DO0: { block: { type: 'mp_forever', inputs: { DO: { block: move(10) } } } },
            DO1: { block: print(itemOf('route', 4)) },
          },
        } as unknown as BlockState,
        print(word('not reached')),
      ]),
    );
    expect(printed).toEqual(['There is no item 4: the list is empty.']);
    expect(end).toMatchObject({
      reason: 'error',
      message: 'There is no item 4: the list is empty.',
    });
  });

  it('is said in the language shown, wherever a run’s end is', () => {
    const english = wordsFor('en', false);
    const thai = wordsFor('th', false);
    for (const [, , sentence] of cases) {
      const mistake = listMistake(sentence)!;
      expect(mistake, sentence).not.toBeNull();
      // The same words as the Python prints.
      expect(english(mistake.key, mistake.values)).toBe(sentence);
      expect(thai(mistake.key, mistake.values)).toMatch(/[฀-๿]/);
    }
    const why = whyStopped('There is no item 7: the list has 3.', [])!;
    expect(say(why.reason)).toBe('The robot stopped. There is no item 7: the list has 3.');
    expect(say({ ...why.reason, who: 'B' })).toMatch(/^Robot B stopped\. There is no item 7/);
    expect(say(why.reason, plainNamer('th'))).toMatch(/^หุ่นหยุดแล้ว ไม่มีอันที่ 7/);
    expect(listMistake('There is a list')).toBeNull();
    expect(listMistakeIn(['hello', LIST_SENTENCES.nothingToTake, 'The program was stopped.'])).toBe(
      LIST_SENTENCES.nothingToTake,
    );
    expect(listMistakeIn(['hello'])).toBeNull();
    expect(EN['lists.nothingToTake']).toBe(LIST_SENTENCES.nothingToTake);
    expect(TH['lists.stopped']).toContain('{why}');
  });
});

describe('a list typed in Python', () => {
  it('is made by the first thing added to it', () => {
    const tabs = program([setNumber('n', 0)]);
    const out = read(tabs, 'list_add(turns, 90)\nfor each in turns:\n    print(each)');
    expect(out.problems).toEqual([]);
    const state = out.state as {
      variables: { name: string; type?: string }[];
    };
    expect(state.variables.map(({ name, type }) => [name, type ?? ''])).toEqual([
      ['n', ''],
      ['each', ''],
      ['turns', LIST_VARIABLE_TYPE],
    ]);
  });

  it('gets a helpful word when a line is not a list block', () => {
    const tabs = program([...route(90), setNumber('n', 0)]);
    const all = (name: string) =>
      `“${name}” is a list. list_add(${name}, 90) adds to it, list_item(${name}, 1) is its first thing, len(${name}) is how many it has, and ${name}.clear() empties it.`;
    expect(problemsOf(tabs, 'route.append(90)')).toEqual([`route.append(90) | ${all('route')}`]);
    expect(problemsOf(tabs, 'print(route[0])')).toEqual([`route[0] | ${all('route')}`]);
    expect(problemsOf(tabs, 'print(route)')).toEqual([`route | ${all('route')}`]);
    expect(problemsOf(tabs, 'route = 5')).toEqual([`route | ${all('route')}`]);
    expect(problemsOf(tabs, 'print(len(stops))')).toEqual([
      'stops | There is no list called “stops”. Add something to it first: list_add(stops, 90).',
    ]);
    expect(problemsOf(tabs, 'list_add(n, 90)')).toEqual([
      'n | “n” holds one thing: it is not a list. Use a list’s name here.',
    ]);
    expect(problemsOf(tabs, 'list_add(route)')).toEqual([
      'list_add(route) | “add … to” writes list_add(route, 90): the list, then the thing to add.',
    ]);
    expect(problemsOf(tabs, 'list_take_first(route)')).toEqual([
      'list_take_first(route) | list_take_first(…) gives a thing: keep it in a variable, for example place = list_take_first(route).',
    ]);
    expect(problemsOf(tabs, 'list_ad(route, 1)')).toEqual([
      'list_ad(route, 1) | There is no block for list_ad(). Did you mean list_add()?',
    ]);
  });
});

describe('the Lists category', () => {
  /** What the flyout asks of the workspace: its variables, and somewhere to put its button. */
  const flyout = (tab: ProgramTab) =>
    listsFlyout(
      Object.assign(tab.workspace, {
        registerButtonCallback: () => undefined,
      }) as unknown as Blockly.WorkspaceSvg,
    );
  const listOf = (items: readonly Record<string, unknown>[]) =>
    new Set(
      items.flatMap((item) => {
        const list = (item.fields as { LIST?: { name: string } } | undefined)?.LIST;
        return list ? [list.name] : [];
      }),
    );

  it('shows its blocks before there is a list, for one called my_list', () => {
    const items = flyout(program([move(10)])[0]!);
    expect(items.map((item) => item.kind).slice(0, 2)).toEqual(['label', 'button']);
    expect(items.slice(2)).toEqual(LIST_CONTENTS);
    expect(listOf(items)).toEqual(new Set([DEFAULT_LIST_NAME]));
    expect(new Set(LIST_CONTENTS.map((item) => item.type))).toEqual(
      new Set([...Object.values(LIST_BLOCKS), 'variables_get']),
    );
  });

  it('shows them for the newest list once there is one', () => {
    const items = flyout(program([...route(1), addToList('places', 2)])[0]!);
    expect(listOf(items)).toEqual(new Set(['places']));
  });

  it('makes a list from a block dragged out, and never offers a list as a variable', () => {
    const [tab] = program([move(10)]);
    const { kind: _kind, ...add } = LIST_CONTENTS[0]!;
    void _kind;
    Blockly.serialization.blocks.append(
      add as unknown as Blockly.serialization.blocks.State,
      tab!.workspace,
    );
    const lists = tab!.workspace.getVariableMap().getVariablesOfType(LIST_VARIABLE_TYPE);
    expect(lists.map((each) => each.getName())).toEqual([DEFAULT_LIST_NAME]);
    const get = tab!.workspace.newBlock('variables_get');
    const offered = (get.getField('VAR') as Blockly.FieldVariable).getOptions(false);
    expect(offered.map(([name]) => name)).not.toContain(DEFAULT_LIST_NAME);
  });
});

describe('“Create list…”', () => {
  afterEach(() => {
    Blockly.dialog.setPrompt();
    Blockly.dialog.setAlert();
  });

  /** Presses the button and answers each question with the next name, `null` for Cancel. */
  function create(tab: ProgramTab, answers: (string | null)[]) {
    const said: string[] = [];
    Blockly.dialog.setPrompt((text, _given, answer) => {
      said.push(text);
      answer(answers.shift() ?? null);
    });
    Blockly.dialog.setAlert((text, closed) => {
      said.push(text);
      closed?.();
    });
    createList(tab.workspace as Blockly.WorkspaceSvg);
    const lists = tab.workspace.getVariableMap().getVariablesOfType(LIST_VARIABLE_TYPE);
    return { said, lists: lists.map((list) => list.getName()) };
  }

  it('makes an empty list with the name typed, and nothing on Cancel', () => {
    expect(create(program([move(10)])[0]!, ['stops']).lists).toEqual(['stops']);
    expect(create(program([move(10)])[0]!, [null]).lists).toEqual([]);
  });

  it('refuses a name there is, says why, and asks again', () => {
    expect(create(program(route(1))[0]!, ['route', 'stops'])).toEqual({
      said: [
        'Name of the new list:',
        'There is already a list called “route”.',
        'Name of the new list:',
      ],
      lists: ['route', 'stops'],
    });
  });
});

describe('a list’s name', () => {
  it('is its own: no other variable, shared variable or list has it', () => {
    const tabs = program([...route(1), setNumber('count', 0)], {
      variables: [{ name: 'laps', id: 'v-laps', type: SHARED_VARIABLE_TYPE }],
    });
    const { workspace } = tabs[0]!;
    expect(listNameTaken('Route', workspace)).toBe('There is already a list called “route”.');
    expect(listNameTaken('count', workspace)).toBe(
      '“count” is already a name in this program. Choose another name.',
    );
    expect(listNameTaken('laps', workspace)).toMatch(/already a name/);
    expect(listNameTaken('stops', workspace)).toBeNull();
    expect(sharedNameTaken('route', tabs)).toBe(
      'The tab “main” has a list called “route”. Choose another name.',
    );
  });

  it('is not a function’s, a tab’s or a shared variable’s, which would be the same in Python', () => {
    const define = (name: string): State => ({
      type: FUNCTION_BLOCKS.define,
      fields: { NAME: name },
      inputs: { DO: { block: move(10) } },
    });
    const same = generateTabs(program(route(1), { blocks: [define('route')] }));
    expect(same.problems.map((each) => each.message)).toEqual([
      'The list “route” has the same name as the function “route”. Rename one of them.',
    ]);
    const tabs = openProgram([
      { name: 'main', bare: true, program: route(1) as unknown as State[] },
      { name: 'route', blocks: [define('go')] },
    ]);
    expect(generateTabs(tabs).problems.map((each) => each.message)).toContain(
      'The list “route” has the same name as the tab “route”. Rename one of them.',
    );
    const input = generateTabs(
      program(route(1), {
        blocks: [
          {
            type: FUNCTION_BLOCKS.define,
            fields: { NAME: 'keep' },
            extraState: { inputs: [{ id: 'i-route', name: 'route' }] },
            inputs: { DO: { block: addToList('route', 1) } },
          },
        ],
      }),
    );
    expect(input.problems.map((each) => each.message)).toEqual([
      '“route” is a list and an input of this block of your own. Rename one of them.',
    ]);
    const shared = generateTabs(
      program(route(1), {
        variables: [{ name: 'Route', id: 'v-route', type: SHARED_VARIABLE_TYPE }],
      }),
    );
    expect(shared.problems.map((each) => each.message)).toContain(
      '“Route” is a shared variable and a list of the tab “main”. Rename one of them.',
    );
  });
});
