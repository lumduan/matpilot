/**
 * "at the same time" (ADR 0025, step 15b): its Python, the program's async mode (D2), the motors
 * a place cut short stops (D4), the same motor in two places (D3; a place that only sets the
 * movement speed does not move the robot, D3 as amended 2026-12-21), and runs on the mat, where
 * both places move at once.
 */
import * as Blockly from 'blockly/core';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { compilePython } from '@/lib/pybricks/compiler';
import { generateProgram, type GenerateOptions } from './generator';
import {
  ENGLISH_BLOCKS,
  applyBlockLanguage,
  loadBlockLanguage,
  loadWorkspace,
  registerBlocks,
  type BlockLanguage,
} from './register';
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
const value = (block: State) => ({ ...num(0), block });
const arithmetic = (op: string, a: State, b: number): State => ({
  type: 'math_arithmetic',
  fields: { OP: op },
  inputs: { A: value(a), B: num(b) },
});
/** "set movement speed to ⟨percent⟩ %". */
const setSpeed = (percent: number | State): State => ({
  type: 'mp_move_speed',
  inputs: { SPEED: typeof percent === 'number' ? num(percent) : value(percent) },
});
/** "start moving, steering ⟨steering⟩". */
const startSteering = (steering: number | State): State => ({
  type: 'mp_move_start_steering',
  inputs: { STEERING: typeof steering === 'number' ? num(steering) : value(steering) },
});
const startMoving: State = { type: 'mp_move_start', fields: { DIRECTION: 'FORWARD' } };
const stopMoving: State = { type: 'mp_move_stop' };
const forever = (blocks: State[]): State => ({ type: 'mp_forever', inputs: { DO: place(blocks) } });
const repeatUntil = (condition: State, blocks: State[]): State => ({
  type: 'controls_whileUntil',
  fields: { MODE: 'UNTIL' },
  inputs: { BOOL: { block: condition }, DO: place(blocks) },
});
/** What "at the same time" with these places says (D3). */
const warningsOf = (places: State[][], mode: 'ALL' | 'RACE' = 'ALL') =>
  generate(program([together(places, mode)])).warnings.map((warning) => warning.message);
const robotIn = (count: string) =>
  `The robot is driven in ${count} places at the same time. If two places command it at once, the later command takes over. That is fine when the places take turns, for example when one waits for a signal from the other.`;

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
      'Motor C is used in two places at the same time. If two places command it at once, the later command takes over. That is fine when the places take turns, for example when one waits for a signal from the other.',
    ]);
  });

  it('does not count a place that only sets the movement speed as moving the robot (D3)', async () => {
    // Project 2's P2-4 ("Lane and gap together"): one place sets the speed by the gap until the
    // car ahead is close, the other steers by the line again and again. "set movement speed" only
    // changes the drive base's settings, which the other place's next "start moving" reads (the
    // Pybricks facts in ./tasks.ts): nothing takes over, so the block says nothing.
    const gap = arithmetic(
      'MULTIPLY',
      arithmetic('MINUS', { type: 'mp_sensor_distance', fields: { PORT: 'F' } }, 60),
      0.5,
    );
    const closer = {
      type: 'mp_sensor_closer',
      fields: { PORT: 'F' },
      inputs: { DISTANCE: num(60) },
    };
    const lane = arithmetic(
      'MULTIPLY',
      arithmetic('MINUS', { type: 'mp_sensor_reflection', fields: { PORT: 'C' } }, 50),
      1.2,
    );
    const { code, problems, warnings } = generate(
      program([
        together(
          [[repeatUntil(closer, [setSpeed(gap)])], [forever([startSteering(lane)])]],
          'RACE',
        ),
      ]),
    );
    expect(problems).toEqual([]);
    expect(warnings).toEqual([]);
    // What a place cut short stops is as before (D4): both places still stop the robot.
    expect(code).toContain(`    async def part_1():
        try:
            while not await distance_sensor_f.distance() < 60:
                await wait(0)
                set_movement_speed((await distance_sensor_f.distance() - 60) * 0.5)
        except GeneratorExit:
            robot.stop()
            raise`);
    expect(code).toContain(`    async def part_2():
        try:
            while True:
                await wait(0)
                drive_with_steering((await colour_sensor_c.reflection() - 50) * 1.2)
        except GeneratorExit:
            robot.stop()
            raise`);
    await expectCompiles(code);
    // Nor with "wait for all", nor where both places only set the speed: neither moves the robot.
    expect(warningsOf([[setSpeed(30)], [startSteering(0)]])).toEqual([]);
    expect(warningsOf([[setSpeed(30)], [setSpeed(60)]])).toEqual([]);
  });

  it('still says so when two places drive, turn or stop the robot (D3)', () => {
    const turn = { type: 'mp_move_turn', inputs: { ANGLE: num(90) } };
    for (const places of [
      [[move(300)], [startMoving]],
      [[move(300)], [turn]],
      [[startSteering(0)], [stopMoving]],
      [[forever([startSteering(0)])], [waitSeconds(1), stopMoving]],
      // A place that sets the speed and drives drives.
      [[setSpeed(30), move(300)], [startSteering(10)]],
      [[forever([setSpeed(30), startMoving])], [forever([startSteering(10)])]],
    ]) {
      expect(warningsOf(places)).toEqual([robotIn('two')]);
      expect(warningsOf(places, 'RACE')).toEqual([robotIn('two')]);
    }
    // Counted by the places that drive: a place that only sets the speed is not one of them.
    expect(warningsOf([[move(300)], [setSpeed(30)], [startMoving]])).toEqual([robotIn('two')]);
    expect(warningsOf([[move(300)], [setSpeed(30), startMoving], [startSteering(5)]])).toEqual([
      robotIn('3'),
    ]);
  });

  it('does not count a place that only reads a motor, or only sets its speed (D3)', async () => {
    // Season 6, episode 5: a leg runs until it stalls; beside it, "if it goes past 90, there is no
    // floor". The second place gives the motor no command, so nothing can take over.
    const position = { type: 'mp_motor_position', fields: { PORT: 'A' } };
    const past90 = {
      type: 'logic_compare',
      fields: { OP: 'GT' },
      inputs: { A: value(position), B: num(90) },
    };
    const untilItStalls: State = {
      type: 'mp_motor_run_until_stalled',
      fields: { PORT: 'A', DIRECTION: 'CLOCKWISE', STRENGTH: 20 },
    };
    const watch = repeatUntil(past90, [waitSeconds(0.1)]);
    const slower: State = {
      type: 'mp_motor_set_speed',
      fields: { PORT: 'A' },
      inputs: { SPEED: num(20) },
    };
    for (const mode of ['ALL', 'RACE'] as const) {
      expect(warningsOf([[untilItStalls], [watch]], mode)).toEqual([]);
      expect(warningsOf([[motorFor('A', 90)], [slower]], mode)).toEqual([]);
      expect(warningsOf([[watch], [watch]], mode)).toEqual([]);
      // A place that watches and then moves it is one of those that command it.
      expect(warningsOf([[untilItStalls], [watch, motorFor('A', -90)]], mode)).toEqual([
        'Motor A is used in two places at the same time. If two places command it at once, the later command takes over. That is fine when the places take turns, for example when one waits for a signal from the other.',
      ]);
    }
    // What a place cut short stops is as before (D4).
    const { code, problems } = generate(program([together([[untilItStalls], [watch]], 'RACE')]));
    expect(problems).toEqual([]);
    expect(code.match(/except GeneratorExit:\n +motor_a\.stop\(\)/g)).toHaveLength(2);
    await expectCompiles(code);
  });

  it('says it in Thai blocks with “two” as a word and more as a digit (thai.md)', async () => {
    // The maintainer, 2026-12-21: "ใน สอง ช่อง" read oddly. Thai writes a number word without
    // spaces (ในสองช่อง), a digit with them (ใน 3 ช่อง).
    const thai: BlockLanguage = await loadBlockLanguage('th');
    applyBlockLanguage(thai);
    try {
      const [motor] = warningsOf([[motorFor('C', 90)], [motorFor('C', -90)]]);
      expect(motor).toMatch(/^มอเตอร์ C ถูกใช้ในสองช่องพร้อมกัน ถ้าสองช่อง/);
      const [three] = warningsOf([[motorFor('C', 90)], [motorFor('C', -90)], [motorFor('C', 45)]]);
      expect(three).toMatch(/^มอเตอร์ C ถูกใช้ใน 3 ช่องพร้อมกัน ถ้าสองช่อง/);
      const [robot] = warningsOf([[move(300)], [startMoving]]);
      expect(robot).toMatch(/^หุ่นยนต์ถูกสั่งให้เคลื่อนที่ในสองช่องพร้อมกัน ถ้าสองช่อง/);
      for (const message of [motor, three, robot]) expect(message).not.toMatch(/ สอง /);
    } finally {
      applyBlockLanguage(ENGLISH_BLOCKS);
    }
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
