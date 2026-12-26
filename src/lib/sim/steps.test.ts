/**
 * The steps of a run (ADR 0028, step 18b): a run of a program's marked copy notes each block as
 * it gets to it, with its time, its part and the variables that changed, and each sensor's
 * reading when it changes, and is otherwise the same run as the plain program's. An error's line
 * in a marked run maps back to the plain file's line.
 */
import * as Blockly from 'blockly/core';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { generateTabs, type SteppedProgram } from '../blocks/generator';
import { FUNCTION_BLOCKS } from '../blocks/functions';
import { loadWorkspace, registerBlocks } from '../blocks/register';
import { SHARED_BLOCKS, SHARED_VARIABLE_TYPE } from '../blocks/shared';
import { plainLine } from '../blocks/steps';
import { MAIN_TAB_ID, linkTab, type ProgramTab } from '../blocks/tabs';
import { runFilesOnTestMat } from './expect-runs';
import { MAX_STEPS, type SimEnd, type SimFile, type SimResult } from './runner';

type State = Record<string, unknown>;

const num = (value: number) => ({ shadow: { type: 'math_number', fields: { NUM: value } } });

function chain(blocks: State[]): State | undefined {
  return blocks.reduceRight<State | undefined>(
    (next, block) => (next ? { ...block, next: { block: next } } : block),
    undefined,
  );
}

const opened: Blockly.Workspace[] = [];
beforeAll(() => registerBlocks());
afterEach(() => {
  for (const workspace of opened.splice(0)) workspace.dispose();
});

interface TabSpec {
  readonly name: string;
  readonly program?: State[];
  readonly blocks?: State[];
  readonly variables?: State[];
}

/** A program in tabs, main first, as the editor holds it. */
function openProgram(specs: TabSpec[]): ProgramTab[] {
  const program: ProgramTab[] = [];
  for (const [index, spec] of specs.entries()) {
    const workspace = new Blockly.Workspace();
    opened.push(workspace);
    program.push({
      id: index === 0 ? MAIN_TAB_ID : `tab-${spec.name}`,
      name: spec.name,
      workspace,
    });
    linkTab(workspace, () => program, null);
  }
  for (const [index, spec] of specs.entries()) {
    const body = chain(spec.program ?? []);
    const state = {
      blocks: {
        languageVersion: 0,
        blocks: [
          ...(index === 0
            ? [
                {
                  type: 'mp_program',
                  id: 'start',
                  x: 0,
                  y: 0,
                  ...(body ? { next: { block: body } } : {}),
                },
              ]
            : []),
          ...(spec.blocks ?? []),
        ],
      },
      variables: spec.variables ?? [],
    };
    if (index === 0) loadWorkspace(program[index]!.workspace, state);
    else Blockly.serialization.workspaces.load(state, program[index]!.workspace);
  }
  return program;
}

/** The plain and the marked copy of a program. */
function make(specs: TabSpec[]): { plain: SimFile[]; stepped: SteppedProgram } {
  const generated = generateTabs(openProgram(specs), { steps: true });
  expect(generated.problems).toEqual([]);
  return { plain: [...generated.files], stepped: generated.stepped! };
}

type Options = Parameters<typeof runFilesOnTestMat>[1];

/** Everything a run gives but its steps, to compare two runs. */
function withoutSteps(result: SimResult): string {
  const { steps: _steps, stepsCut: _cut, readings: _readings, ...rest } = result;
  void [_steps, _cut, _readings];
  return JSON.stringify(rest);
}

/** Runs both copies; the runs are the same apart from the steps. Gives the marked run. */
async function runBoth(specs: TabSpec[], options: Options = {}) {
  const { plain, stepped } = make(specs);
  const before = await runFilesOnTestMat(plain, options);
  const marked = await runFilesOnTestMat(stepped.files, options);
  expect(withoutSteps(marked)).toBe(withoutSteps(before));
  expect('steps' in before || 'readings' in before || 'stepsCut' in before).toBe(false);
  expect(marked.steps).toBeDefined();
  // Steps come in time order, and each names a block of the table.
  for (const [i, step] of marked.steps!.entries()) {
    expect(stepped.blocks[step.n]).toBeDefined();
    if (i > 0) expect(step.timeMs).toBeGreaterThanOrEqual(marked.steps![i - 1]!.timeMs);
  }
  // Plain data only: what a Web Worker's message keeps.
  expect(structuredClone(marked)).toEqual(marked);
  return { plain, stepped, before, marked };
}

const blockOf = (stepped: SteppedProgram, n: number) => stepped.blocks[n]!.blockId;
const VARIABLES = [{ name: 'x', id: 'v-x', type: '' }];
const setX = (value: number): State => ({
  type: 'variables_set',
  fields: { VAR: { id: 'v-x' } },
  inputs: { VALUE: num(value) },
});
const changeX = (id: string): State => ({
  type: 'math_change',
  id,
  fields: { VAR: { id: 'v-x' } },
  inputs: { DELTA: num(1) },
});
const move = (mm: number, id?: string): State => ({
  type: 'mp_move',
  ...(id ? { id } : {}),
  fields: { DIRECTION: 'FORWARD', UNIT: 'MM' },
  inputs: { AMOUNT: num(mm) },
});

describe('the steps of a run (ADR 0028, 18b)', () => {
  it('note each block as the run gets to it, with its time, and change nothing else', async () => {
    const { stepped, marked } = await runBoth([
      {
        name: 'main',
        program: [
          move(100, 'first'),
          { type: 'mp_wait', id: 'wait', inputs: { TIME: num(500) } },
          move(200, 'second'),
        ],
      },
    ]);
    const order = marked.steps!.map((step) => blockOf(stepped, step.n));
    expect(order).toEqual(['start', 'first', 'wait', 'second']);
    // Each step is before its block runs: the wait starts where the first move ended.
    const at = (id: string) => marked.steps!.find((step) => blockOf(stepped, step.n) === id)!;
    expect(at('start').timeMs).toBe(0);
    expect(at('first').timeMs).toBe(0);
    expect(at('wait').timeMs).toBeGreaterThan(0);
    expect(at('second').timeMs).toBeGreaterThanOrEqual(at('wait').timeMs + 500);
    // A program without run_task has no parts.
    expect(marked.steps!.every((step) => step.part === null)).toBe(true);
    expect(marked.stepsCut).toBe(false);
  });

  it('note the variables that changed since the step before, and a block of your own’s inputs', async () => {
    const shared = { name: 'score', id: 'v-score', type: SHARED_VARIABLE_TYPE };
    const define: State = {
      type: FUNCTION_BLOCKS.define,
      id: 'def-add',
      x: 0,
      y: 400,
      fields: { NAME: 'add', 'INPUT_add-amount': 'amount' },
      extraState: { inputs: [{ id: 'add-amount', name: 'amount' }] },
      inputs: {
        DO: {
          block: {
            type: SHARED_BLOCKS.change,
            id: 'add-score',
            fields: { VAR: { id: 'v-score' } },
            inputs: {
              DELTA: {
                ...num(0),
                block: {
                  type: FUNCTION_BLOCKS.input,
                  extraState: { input: 'add-amount', name: 'amount' },
                },
              },
            },
          },
        },
      },
    };
    const call = (amount: number): State => ({
      type: FUNCTION_BLOCKS.call,
      fields: { FUNC: 'def-add' },
      extraState: { name: 'add', inputs: [{ id: 'add-amount', name: 'amount' }] },
      inputs: { 'ARG_add-amount': num(amount) },
    });
    const program = [
      setX(5),
      {
        type: 'controls_repeat_ext',
        id: 'repeat',
        inputs: { TIMES: num(3), DO: { block: changeX('change') } },
      },
      call(10),
      call(20),
      { type: 'mp_print', id: 'print', inputs: { VALUE: num(0) } },
    ];
    // In one file, and with the block of your own in a tab of its own (setup.score).
    for (const specs of [
      [{ name: 'main', program, blocks: [define], variables: [...VARIABLES, shared] }],
      [
        { name: 'main', program, variables: [...VARIABLES, shared] },
        { name: 'moves', blocks: [define], variables: [shared] },
      ],
    ] satisfies TabSpec[][]) {
      const { stepped, marked } = await runBoth(specs);
      const score = specs.length === 1 ? 'score' : 'setup.score';
      const changes = marked.steps!.filter((step) => step.variables);
      // The first step notes every variable it sees; then only what changed.
      expect(marked.steps![0]!.variables).toEqual({ x: 0, [score]: 0 });
      expect(changes.map((step) => step.variables!.x).filter((x) => x !== undefined)).toEqual([
        0, 5, 6, 7, 8,
      ]);
      expect(changes.map((step) => step.variables![score]).filter((s) => s !== undefined)).toEqual([
        0, 10, 30,
      ]);
      // Inside the block of your own, its input, as it was called.
      const called = marked.steps!.filter((step) => blockOf(stepped, step.n) === 'def-add');
      expect(called.map((step) => step.variables?.amount)).toEqual([10, 20]);
      // The input is the same at the next step inside, so it is not noted again.
      const inside = marked.steps!.filter((step) => blockOf(stepped, step.n) === 'add-score');
      expect(inside.map((step) => step.variables?.amount)).toEqual([undefined, undefined]);
      // The loop block is a step at its start and at the end of each round.
      expect(marked.steps!.filter((step) => blockOf(stepped, step.n) === 'repeat')).toHaveLength(4);
      // The last step sees the last change.
      const last = marked.steps!.at(-1)!;
      expect(blockOf(stepped, last.n)).toBe('print');
      expect(last.variables).toEqual({ [score]: 30 });
    }
  });

  it('note a big number as a number, and a list or a long text as a short text', async () => {
    const set = (value: State): State => ({
      type: 'variables_set',
      fields: { VAR: { id: 'v-x' } },
      inputs: { VALUE: { block: value } },
    });
    const long = 'a long line of text, longer than the sixty characters a value keeps';
    const { marked } = await runBoth([
      {
        name: 'main',
        program: [
          set({ type: 'math_number', fields: { NUM: 3_000_000_000 } }),
          set({
            type: 'lists_create_with',
            extraState: { itemCount: 3 },
            inputs: { ADD0: num(1), ADD1: num(2), ADD2: num(3) },
          }),
          set({ type: 'text', fields: { TEXT: long } }),
          set({ type: 'logic_boolean', fields: { BOOL: 'TRUE' } }),
          { type: 'mp_print', inputs: { VALUE: num(0) } },
        ],
        variables: VARIABLES,
      },
    ]);
    const values = marked.steps!.flatMap((step) => (step.variables ? [step.variables.x] : []));
    expect(values).toEqual([0, 3_000_000_000, '[1, 2, 3]', `${long.slice(0, 57)}...`, true]);
  });

  it('give each step its part: a “when” block’s, the program’s, and the places of “at the same time”', async () => {
    const timerOver = (ms: number): State => ({
      type: 'logic_compare',
      fields: { OP: 'GT' },
      inputs: { A: { block: { type: 'mp_timer' } }, B: num(ms) },
    });
    const { stepped, marked } = await runBoth([
      {
        name: 'main',
        program: [
          {
            type: 'mp_at_once',
            id: 'both',
            extraState: { parts: 2 },
            inputs: {
              DO0: { block: move(100, 'drive') },
              DO1: { block: { type: 'mp_wait', id: 'pause', inputs: { TIME: num(300) } } },
            },
          },
          { type: 'mp_wait', id: 'wait', inputs: { TIME: num(1500) } },
        ],
        blocks: [
          {
            type: 'mp_when',
            id: 'when',
            x: 0,
            y: 400,
            inputs: { CONDITION: { block: timerOver(500) } },
            next: { block: { type: 'mp_hub_beep', id: 'beep' } },
          },
        ],
      },
    ]);
    const parts = new Map(marked.steps!.map((step) => [blockOf(stepped, step.n), step.part]));
    expect(Object.fromEntries(parts)).toEqual({
      start: 'main',
      both: 'main',
      drive: 'part_1',
      pause: 'part_2',
      wait: 'main',
      when: 'when_1',
      beep: 'when_1',
    });
    // The "when" block fires once, after 500 ms.
    const fired = marked.steps!.filter((step) => blockOf(stepped, step.n) === 'when');
    expect(fired).toHaveLength(1);
    expect(fired[0]!.timeMs).toBeGreaterThan(500);
  });

  it('stop at the cap, and the run goes on as before', async () => {
    const { marked } = await runBoth(
      [
        {
          name: 'main',
          program: [
            {
              type: 'mp_forever',
              inputs: { DO: { block: { type: 'mp_wait', inputs: { TIME: num(1) } } } },
            },
          ],
        },
      ],
      // wait(1) takes the engine's step, 5 ms: two steps a round, 24,000 in a minute.
      { timeLimitMs: 60_000 },
    );
    expect(marked.steps).toHaveLength(MAX_STEPS);
    expect(marked.stepsCut).toBe(true);
    expect(marked.end).toEqual({ reason: 'time' });
  });

  it('note a sensor’s reading when it changes, as the program reads it', async () => {
    const options: Options = {
      sensors: [{ type: 'distance', port: 'C', xMm: 60, yMm: 0, facing: 'forward' }],
      mat: { widthMm: 2362, heightMm: 1143, pixels: null, objects: [], walls: true },
    };
    const code = (marked: boolean) => `from pybricks.parameters import Direction, Port
from pybricks.pupdevices import Motor, UltrasonicSensor
from pybricks.robotics import DriveBase

sonar = UltrasonicSensor(Port.C)
robot = DriveBase(Motor(Port.A, positive_direction=Direction.COUNTERCLOCKWISE), Motor(Port.B), 56, 112)
${marked ? '_mp_step(0)\n' : ''}for i in range(3):
    print(sonar.distance())
robot.straight(100)
for i in range(3):
    print(sonar.distance())
`;
    const plain = await runFilesOnTestMat([{ name: 'main.py', code: code(false) }], options);
    const marked = await runFilesOnTestMat([{ name: 'main.py', code: code(true) }], options);
    expect(withoutSteps(marked)).toBe(withoutSteps(plain));
    const printed = marked.events
      .filter((event) => event.kind === 'print')
      .map((e) => Number(e.text));
    expect(printed).toHaveLength(6);
    expect(new Set(printed).size).toBe(2);
    expect(marked.readings!.map(({ port, kind, value }) => ({ port, kind, value }))).toEqual([
      { port: 'C', kind: 'distance', value: printed[0] },
      { port: 'C', kind: 'distance', value: printed[3] },
    ]);
    expect(printed[0]! - printed[3]!).toBeCloseTo(100, -1);
    expect(marked.readings![1]!.timeMs).toBeGreaterThan(marked.readings![0]!.timeMs);
  });

  it('note a colour sensor’s colour and reflection when they change', async () => {
    // A mat at 1 px/mm: white, then red from x = 200 mm.
    const [width, height] = [400, 200];
    const data = new Uint8ClampedArray(width * height * 4);
    for (let i = 0; i < width * height; i += 1) {
      const red = i % width >= 200;
      data.set(red ? [220, 30, 40, 255] : [255, 255, 255, 255], i * 4);
    }
    const options: Options = {
      start: { xMm: 80, yMm: 100, headingDeg: 0 },
      sensors: [{ type: 'color', port: 'D', xMm: 40, yMm: 0, facing: 'down' }],
      mat: { widthMm: width, heightMm: height, pixels: { width, height, data }, objects: [] },
    };
    const code = `from pybricks.parameters import Direction, Port
from pybricks.pupdevices import ColorSensor, Motor
from pybricks.robotics import DriveBase

eye = ColorSensor(Port.D)
robot = DriveBase(Motor(Port.A, positive_direction=Direction.COUNTERCLOCKWISE), Motor(Port.B), 56, 112)
_mp_step(0)
for i in range(2):
    print(eye.color(), eye.reflection())
robot.straight(150)
for i in range(2):
    print(eye.color(), eye.reflection())
`;
    const marked = await runFilesOnTestMat([{ name: 'main.py', code }], options);
    expect(marked.end).toEqual({ reason: 'finished' });
    const printed = marked.events.filter((event) => event.kind === 'print').map((e) => e.text);
    expect(printed[0]).toMatch(/^Color\.WHITE /);
    expect(printed[3]).toMatch(/^Color\.RED /);
    const read = (kind: string) =>
      marked.readings!.filter((each) => each.kind === kind).map((each) => each.value);
    expect(read('color')).toEqual(['WHITE', 'RED']);
    expect(read('reflection')).toEqual([
      Number(printed[0]!.split(' ')[1]),
      Number(printed[3]!.split(' ')[1]),
    ]);
    expect(marked.readings!.every((each) => each.port === 'D')).toBe(true);
  });

  it('give an error’s line in the marked file, which maps back to the plain file’s line', async () => {
    const { plain, stepped } = make([
      {
        name: 'main',
        program: [
          { type: 'mp_print', inputs: { VALUE: num(1) } },
          {
            type: 'mp_print',
            inputs: {
              VALUE: {
                block: {
                  type: 'math_arithmetic',
                  fields: { OP: 'DIVIDE' },
                  inputs: { A: num(1), B: num(0) },
                },
              },
            },
          },
        ],
      },
    ]);
    const before = await runFilesOnTestMat(plain);
    const marked = await runFilesOnTestMat(stepped.files);
    expect(before.end).toMatchObject({ reason: 'error', file: 'main.py' });
    expect(marked.end).toMatchObject({ reason: 'error', file: 'main.py' });
    const error = (result: SimResult) => result.end as Extract<SimEnd, { reason: 'error' }>;
    const line = error(marked).line!;
    expect(plain[0]!.code.split('\n')[error(before).line! - 1]).toContain('print(1 / 0)');
    expect(line).toBeGreaterThan(error(before).line!);
    expect(plainLine(stepped, 'main.py', line)).toBe(error(before).line);
    // With its line mapped, the run is the plain run.
    const mapped = {
      ...marked,
      end: { ...error(marked), line: plainLine(stepped, 'main.py', line) },
      trace: marked.trace!.map((at) => ({ ...at, line: plainLine(stepped, at.file, at.line) })),
    };
    expect(withoutSteps(mapped)).toBe(withoutSteps(before));
  });
});
