/**
 * "at the same time" (ADR 0025, step 15b): its Python, the program's async mode (D2), the motors
 * a place cut short stops (D4), the same motor in two places (D3), and runs on the mat, where
 * both places move at once.
 */
import * as Blockly from 'blockly/core';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { compilePython } from '@/lib/pybricks/compiler';
import { generateProgram, type GenerateOptions } from './generator';
import { loadWorkspace, registerBlocks } from './register';
import { MAX_PARTS, TASKS_BLOCK, addPart, removePart } from './tasks';
import { runResultOnTestMat } from '../sim/expect-runs';

type State = Record<string, unknown>;

const num = (value: number) => ({ shadow: { type: 'math_number', fields: { NUM: value } } });

function chain(blocks: State[]): State | undefined {
  return blocks.reduceRight<State | undefined>(
    (next, block) => (next ? { ...block, next: { block: next } } : block),
    undefined,
  );
}

const place = (blocks: State[]) => {
  const body = chain(blocks);
  return body ? { block: body } : undefined;
};

/** "at the same time" with these places. */
function together(places: State[][], mode: 'ALL' | 'RACE' = 'ALL'): State {
  const inputs: State = {};
  for (const [index, blocks] of places.entries()) {
    const body = place(blocks);
    if (body) inputs[`DO${index}`] = body;
  }
  return {
    type: TASKS_BLOCK,
    fields: { MODE: mode },
    extraState: { parts: places.length },
    inputs,
  };
}

function program(blocks: State[], variables: State[] = []): State {
  const body = chain(blocks);
  return {
    variables,
    blocks: {
      languageVersion: 0,
      blocks: [{ type: 'mp_program', x: 0, y: 0, ...(body ? { next: { block: body } } : {}) }],
    },
  };
}

function generate(state: State, options: GenerateOptions = {}) {
  const workspace = new Blockly.Workspace();
  try {
    loadWorkspace(workspace, state);
    return generateProgram(workspace, options);
  } finally {
    workspace.dispose();
  }
}

async function expectCompiles(code: string) {
  const outcome = await compilePython(code);
  expect(
    outcome.ok,
    outcome.ok ? '' : `${outcome.error.message} (line ${outcome.error.line})\n${code}`,
  ).toBe(true);
}

const move = (mm: number): State => ({
  type: 'mp_move',
  fields: { DIRECTION: 'FORWARD', UNIT: 'MM' },
  inputs: { AMOUNT: num(mm) },
});
const motorFor = (port: string, degrees: number): State => ({
  type: 'mp_motor_run_for',
  fields: { PORT: port, DIRECTION: 'CLOCKWISE', UNIT: 'DEGREES' },
  inputs: { AMOUNT: num(degrees) },
});
const waitSeconds = (seconds: number): State => ({
  type: 'mp_wait_seconds',
  inputs: { SECONDS: num(seconds) },
});

beforeAll(() => registerBlocks());

// The compiler's Emscripten loader reads the .wasm from disk only when fetch is absent.
beforeEach(() => {
  vi.stubGlobal('fetch', undefined);
});

describe('“at the same time” in Python', () => {
  it('runs the program with run_task, each place a part, and goes on below', async () => {
    const { code, problems, warnings, runsTasks } = generate(
      program([together([[move(300)], [motorFor('C', 90)]]), { type: 'mp_move_turn', inputs: {} }]),
    );
    expect(problems).toEqual([]);
    expect(warnings).toEqual([]);
    expect(runsTasks).toBe(true);
    expect(code).toContain('from pybricks.tools import multitask, run_task');
    expect(code)
      .toContain(`# --- Main -----------------------------------------------------------------
async def main():
    async def part_1():
        await robot.straight(300)

    async def part_2():
        await motor_c.run_angle(motor_c_speed, 90)

    await multitask(part_1(), part_2())
    await robot.turn(0)


try:
    run_task(main())
finally:
    robot.stop()
    motor_c.stop()
    left_wheel.stop()
    right_wheel.stop()
`);
    await expectCompiles(code);
  });

  it('leaves a program without the block exactly as it was (D2)', () => {
    const { code, runsTasks } = generate(program([move(300), waitSeconds(1)]));
    expect(runsTasks).toBe(false);
    expect(code).not.toMatch(/await|async|run_task/);
    expect(code).toContain('try:\n    robot.straight(300)\n    wait(1000)\nfinally:');
  });

  it('runs every program with run_task when asked to (a robot in a team, ADR 0026 D4)', async () => {
    const { code, runsTasks } = generate(program([move(300), waitSeconds(1)]), {
      runTask: true,
    });
    expect(runsTasks).toBe(true);
    expect(code).toContain(
      'async def main():\n    await robot.straight(300)\n    await wait(1000)\n\n\ntry:\n    run_task(main())\nfinally:',
    );
    await expectCompiles(code);
  });

  it('stops the motors of a place cut short (D4), and only in that mode', async () => {
    const { code } = generate(
      program([
        together(
          [
            [move(300)],
            [{ type: 'mp_forever', inputs: { DO: place([motorFor('C', 90), waitSeconds(0.2)]) } }],
          ],
          'RACE',
        ),
      ]),
    );
    expect(code).toContain(`    async def part_2():
        try:
            while True:
                await motor_c.run_angle(motor_c_speed, 90)
                await wait(200)
        except GeneratorExit:
            motor_c.stop()
            raise

    await multitask(part_1(), part_2(), race=True)`);
    expect(code).toContain(`    async def part_1():
        try:
            await robot.straight(300)
        except GeneratorExit:
            robot.stop()
            raise`);
    await expectCompiles(code);
  });

  it('says so when one motor is in two places, without stopping the program (D3)', () => {
    const { problems, warnings } = generate(
      program([together([[motorFor('C', 90)], [motorFor('C', -90)]])]),
    );
    expect(problems).toEqual([]);
    expect(warnings.map((warning) => warning.message)).toEqual([
      'Motor C is in two places at the same time: the later command takes over, and the other place goes on with its next block.',
    ]);
  });

  it('gives the other places a turn in a loop that would not give one', async () => {
    const { code } = generate(
      program(
        [
          together([
            [
              move(300),
              {
                type: 'variables_set',
                fields: { VAR: { id: 'ready' } },
                inputs: { VALUE: num(1) },
              },
            ],
            [
              {
                type: 'controls_whileUntil',
                fields: { MODE: 'UNTIL' },
                inputs: {
                  BOOL: { block: { type: 'variables_get', fields: { VAR: { id: 'ready' } } } },
                  DO: place([{ type: 'mp_light_off' }]),
                },
              },
            ],
          ]),
        ],
        [{ name: 'ready', id: 'ready' }],
      ),
    );
    // The place that only reads “ready” needs no global; the one that sets it does.
    expect(code).toContain('    async def part_1():\n        global ready\n');
    expect(code).toContain(`    async def part_2():
        while not ready:
            await wait(0)
            hub.display.off()`);
    // A loop that waits anyway gets nothing more.
    expect(code).not.toContain('await wait(0)\n            await');
    await expectCompiles(code);
  });

  it('awaits a block of your own that moves, and makes it async def', async () => {
    const state = program([
      together([
        [
          {
            type: 'mp_func_call',
            fields: { FUNC: 'fwd' },
            extraState: { name: 'forward', inputs: [] },
          },
        ],
        [waitSeconds(1)],
      ]),
    ]);
    (state.blocks as { blocks: State[] }).blocks.push({
      type: 'mp_func_define',
      id: 'fwd',
      x: 0,
      y: 300,
      fields: { NAME: 'forward' },
      inputs: { DO: place([move(100)]) },
    });
    const { code, problems } = generate(state);
    expect(problems).toEqual([]);
    expect(code).toContain('async def forward():\n    await robot.straight(100)');
    expect(code).toContain('async def part_1():\n        await forward()');
    await expectCompiles(code);
  });
});

describe('“at the same time” on the mat', () => {
  it('drives and turns the motor at once: the run takes the longer part’s time', async () => {
    const alone = generate(program([move(300), motorFor('C', 720)]));
    const both = generate(program([together([[move(300)], [motorFor('C', 720)]])]));
    const one = await runResultOnTestMat(alone.code);
    const two = await runResultOnTestMat(both.code);
    expect(one.end).toEqual({ reason: 'finished' });
    expect(two.end).toEqual({ reason: 'finished' });
    // One after the other takes as long as both; at the same time, about the longer one.
    expect(two.timeMs).toBeLessThan(one.timeMs * 0.8);
  });

  it('“until the first one finishes” ends the endless place when the drive ends', async () => {
    const { code } = generate(
      program([
        together(
          [
            [move(200)],
            [
              {
                type: 'mp_forever',
                inputs: { DO: place([{ type: 'mp_light_off' }, waitSeconds(0.1)]) },
              },
            ],
          ],
          'RACE',
        ),
        {
          type: 'mp_print',
          inputs: { VALUE: { shadow: { type: 'text', fields: { TEXT: 'after' } } } },
        },
      ]),
    );
    const result = await runResultOnTestMat(code, 30_000);
    expect(result.end).toEqual({ reason: 'finished' });
    expect(result.events.some((event) => event.kind === 'print' && event.text === 'after')).toBe(
      true,
    );
    expect(result.timeMs).toBeLessThan(5000);
  });
});

describe('places: ⊕ and ⊖', () => {
  let workspace: Blockly.Workspace;
  afterEach(() => workspace?.dispose());

  it('adds places up to the most, and removes one keeping its blocks loose', () => {
    workspace = new Blockly.Workspace();
    const block = Blockly.serialization.blocks.append(
      together([[], [{ type: 'mp_light_off' }]]) as unknown as Blockly.serialization.blocks.State,
      workspace,
    );
    for (let i = 0; i < MAX_PARTS + 2; i += 1) addPart(block);
    expect(Blockly.serialization.blocks.save(block)?.extraState).toEqual({ parts: MAX_PARTS });
    expect(block.getField('ADD')).toBeNull();
    for (let i = 0; i < MAX_PARTS; i += 1) removePart(block);
    expect(Blockly.serialization.blocks.save(block)?.extraState).toEqual({ parts: 2 });
    removePart(block);
    expect(block.getInput('DO1')).toBeTruthy();
    expect(block.getField('REMOVE')).toBeNull();
  });
});

describe('names a program that runs with run_task needs', () => {
  it('keeps a variable called main, multitask or run_task from replacing them', async () => {
    const { code, problems } = generate(
      program(
        [
          together([
            [
              {
                type: 'variables_set',
                fields: { VAR: { id: 'v-main' } },
                inputs: { VALUE: num(1) },
              },
            ],
            [
              {
                type: 'variables_set',
                fields: { VAR: { id: 'v-multitask' } },
                inputs: { VALUE: num(2) },
              },
            ],
          ]),
        ],
        [
          { name: 'main', id: 'v-main' },
          { name: 'multitask', id: 'v-multitask' },
        ],
      ),
    );
    expect(problems).toEqual([]);
    expect(code).toContain('async def main():');
    expect(code).toContain('await multitask(part_1(), part_2())');
    // The variables are renamed, so `main` and `multitask` stay Pybricks' and the program's.
    expect(code).not.toMatch(/^main = 0$/m);
    expect(code).not.toMatch(/^multitask = 0$/m);
    await expectCompiles(code);
  });
});
