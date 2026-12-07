/**
 * The Messages blocks (ADR 0026, step 16c): their Python, alone and in a program that runs with
 * run_task, each robot's channels, and runs: on the mat alone, and two robots that talk through
 * the team's radio (../sim/team.ts).
 */
import { loadMicroPython } from '@micropython/micropython-webassembly-pyscript';
import * as Blockly from 'blockly/core';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { compilePython } from '@/lib/pybricks/compiler';
import { generateProgram, type GenerateOptions } from './generator';
import { MESSAGE_BLOCKS, MESSAGE_MAX_BYTES, ROBOT_A_CHANNELS, ROBOT_B_CHANNELS } from './messages';
import { loadWorkspace, registerBlocks } from './register';
import { TASKS_BLOCK } from './tasks';
import { runFilesOnTestMat } from '../sim/expect-runs';
import type { LoadMicroPython, SimInput } from '../sim/runner';
import { runTeam } from '../sim/team';

type State = Record<string, unknown>;

const num = (value: number) => ({ shadow: { type: 'math_number', fields: { NUM: value } } });
const text = (value: string) => ({ shadow: { type: 'text', fields: { TEXT: value } } });

function chain(blocks: State[]): State | undefined {
  return blocks.reduceRight<State | undefined>(
    (next, block) => (next ? { ...block, next: { block: next } } : block),
    undefined,
  );
}

function program(blocks: State[]): State {
  const body = chain(blocks);
  return {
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

const send = (message: State = text('go')): State => ({
  type: MESSAGE_BLOCKS.send,
  inputs: { MESSAGE: message },
});
const waitFor = (message: State = text('go')): State => ({
  type: MESSAGE_BLOCKS.wait,
  inputs: { MESSAGE: message },
});
const printLast: State = {
  type: 'mp_print',
  inputs: { VALUE: { ...text(''), block: { type: MESSAGE_BLOCKS.last } } },
};
const move = (mm: number): State => ({
  type: 'mp_move',
  fields: { DIRECTION: 'FORWARD', UNIT: 'MM' },
  inputs: { AMOUNT: num(mm) },
});

beforeAll(() => registerBlocks());

// The compiler's Emscripten loader reads the .wasm from disk only when fetch is absent.
beforeEach(() => {
  vi.stubGlobal('fetch', undefined);
});

describe('the Messages blocks in Python', () => {
  it('make the radio in Setup, its channels in Config, and send, wait and read', async () => {
    const { code, problems, usesMessages } = generate(program([send(), waitFor(), printLast]));
    expect(problems).toEqual([]);
    expect(usesMessages).toBe(true);
    expect(code).toContain('from pybricks.messaging import BLERadio');
    expect(code)
      .toContain(`# --- Config ---------------------------------------------------------------
RADIO_SEND_CHANNEL = 1  # this robot sends its messages on this channel
RADIO_HEAR_CHANNEL = 2  # and hears the other robot on this one`);
    expect(code).toContain(
      'radio = BLERadio(broadcast_channel=RADIO_SEND_CHANNEL, observe_channels=[RADIO_HEAR_CHANNEL])',
    );
    expect(code)
      .toContain(`# --- Main -----------------------------------------------------------------
radio.broadcast('go')
while not radio.observe(RADIO_HEAR_CHANNEL) == 'go':
    wait(10)
print(radio.observe(RADIO_HEAR_CHANNEL))
`);
    await expectCompiles(code);
  });

  it('give robot B the other channels, so each hears the other', () => {
    expect(ROBOT_B_CHANNELS).toEqual({
      broadcast: ROBOT_A_CHANNELS.observe,
      observe: ROBOT_A_CHANNELS.broadcast,
    });
    const { code } = generate(program([send()]), { radio: ROBOT_B_CHANNELS });
    expect(code).toContain('RADIO_SEND_CHANNEL = 2');
    expect(code).toContain('RADIO_HEAR_CHANNEL = 1');
  });

  it('await sending in a program that runs with run_task, and wait without an extra turn', async () => {
    const { code } = generate(program([send(num(3)), waitFor(), printLast]), { runTask: true });
    expect(code).toContain(`async def main():
    await radio.broadcast(3)
    while not radio.observe(RADIO_HEAR_CHANNEL) == 'go':
        await wait(10)
    print(radio.observe(RADIO_HEAR_CHANNEL))
`);
    // The radio is made before run_task.
    expect(code.indexOf('radio = BLERadio(')).toBeLessThan(code.indexOf('run_task(main())'));
    await expectCompiles(code);
  });

  it('refuse a word too long for the radio', () => {
    const long = 'x'.repeat(MESSAGE_MAX_BYTES + 1);
    const { problems } = generate(program([send(text(long)), waitFor(text('ok'))]));
    expect(problems.map((problem) => problem.message)).toEqual([
      `A message is at most ${MESSAGE_MAX_BYTES} letters: the radio carries only a little. Use a shorter word.`,
    ]);
    expect(generate(program([send(text('x'.repeat(MESSAGE_MAX_BYTES)))])).problems).toEqual([]);
  });

  it('leave a program without them as it was', () => {
    const { code, usesMessages } = generate(program([move(100)]));
    expect(usesMessages).toBe(false);
    expect(code).not.toMatch(/radio|BLERadio|RADIO_/);
  });
});

describe('the Messages blocks on the mat', () => {
  it('alone: a message goes to nobody, and nothing comes back', async () => {
    const { code } = generate(program([send(), printLast]));
    const result = await runFilesOnTestMat([{ name: 'main.py', code }]);
    expect(result.end).toEqual({ reason: 'finished' });
    expect(
      result.events.filter((event) => event.kind === 'print').map((event) => event.text),
    ).toEqual(['None']);
  });

  it('alone: “wait until message” waits until the time runs out', async () => {
    const { code } = generate(program([waitFor(), move(100)]));
    const result = await runFilesOnTestMat([{ name: 'main.py', code }], { timeLimitMs: 3000 });
    expect(result.end).toEqual({ reason: 'time' });
    expect(result.frames.at(-1)!.pose.xMm).toBeCloseTo(1000, 0);
  });

  it('two robots: A drives and sends “go”; B waits for it, then drives', async () => {
    const a = generate(program([move(200), send()]), { runTask: true, radio: ROBOT_A_CHANNELS });
    const b = generate(program([waitFor(), move(200)]), { runTask: true, radio: ROBOT_B_CHANNELS });
    const input = (files: readonly { name: string; code: string }[], yMm: number): SimInput => ({
      files,
      robot: {
        wheelDiameterMm: 56,
        trackMm: 112,
        left: 'A',
        right: 'B',
        mirrored: 'left',
        motorTopSpeedDegS: 1000,
        outline: { minX: -60, maxX: 60, minY: -50, maxY: 50 },
      },
      start: { xMm: 300, yMm, headingDeg: 0 },
      timeLimitMs: 20_000,
      driveSpeed: null,
      sensors: [],
      mat: {
        widthMm: 2000,
        heightMm: 1000,
        pixels: { width: 1, height: 1, data: new Uint8ClampedArray([255, 255, 255, 255]) },
        objects: [],
        walls: false,
      },
    });
    const run = await runTeam(loadMicroPython as unknown as LoadMicroPython, [
      { name: 'robot A', input: input(a.files, 250) },
      { name: 'robot B', input: input(b.files, 750) },
    ]);
    const [robotA, robotB] = run.robots;
    expect(robotA!.result.end).toEqual({ reason: 'finished' });
    expect(robotB!.result.end).toEqual({ reason: 'finished' });
    // A's "go" went out on its channel, and B heard it.
    const go = run.messages.find(
      (message) => message.from === 'robot A' && message.text === "'go'",
    );
    expect(go?.channel).toBe(ROBOT_A_CHANNELS.broadcast);
    const heard = go?.heard.find((each) => each.by === 'robot B');
    expect(heard).toBeDefined();
    // B stood still until it heard "go", then drove 200 mm.
    const movedAt = robotB!.result.frames.find((frame) => frame.pose.xMm > 301)?.t ?? Infinity;
    expect(movedAt).toBeGreaterThanOrEqual(heard!.at);
    expect(robotB!.result.frames.at(-1)!.pose.xMm).toBeCloseTo(500, 0);
    expect(robotA!.result.frames.at(-1)!.pose.xMm).toBeCloseTo(500, 0);
  });
});

describe('the Messages blocks in a program with “at the same time”', () => {
  it('compile when a place sends and the other waits', async () => {
    const { code, problems } = generate(
      program([
        {
          type: TASKS_BLOCK,
          fields: { MODE: 'RACE' },
          extraState: { parts: 2 },
          inputs: {
            DO0: { block: chain([move(300), send(text('done'))]) },
            DO1: { block: waitFor(text('stop')) },
          },
        },
      ]),
    );
    expect(problems).toEqual([]);
    expect(code).toContain("await radio.broadcast('done')");
    await expectCompiles(code);
  });
});
