import * as Blockly from 'blockly/core';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { compilePython } from '@/lib/pybricks/compiler';
import { planPath } from '../mats/path';
import { generateProgram } from './generator';
import {
  PERCENT_SHADOW,
  TURN_SHADOW,
  describeSteps,
  incomingData,
  readIncoming,
  stepsToBlocks,
} from './incoming';
import { wordsFor } from '../i18n/words';
import { loadWorkspace, registerBlocks } from './register';
import { SHADOW } from './simple-definitions';

beforeAll(() => registerBlocks());

const english = wordsFor('en');
const thai = wordsFor('th');

const steps = planPath({ xMm: 200, yMm: 200, headingDeg: 0 }, [
  { kind: 'point', xMm: 800, yMm: 200 },
  { kind: 'point', xMm: 800, yMm: 500 },
]).steps;

/** Loads the blocks under "when the program starts" and gives their types and the Python. */
async function blocksOf(body: NonNullable<ReturnType<typeof stepsToBlocks>>) {
  const workspace = new Blockly.Workspace();
  try {
    loadWorkspace(workspace, {
      blocks: {
        languageVersion: 0,
        blocks: [{ type: 'mp_program', x: 0, y: 0, next: { block: body } }],
      },
    });
    const types = workspace.getAllBlocks(false).map((block) => block.type);
    const { code } = generateProgram(workspace);
    vi.stubGlobal('fetch', undefined);
    try {
      const outcome = await compilePython(code);
      expect(outcome.ok, outcome.ok ? '' : outcome.error.message).toBe(true);
    } finally {
      vi.unstubAllGlobals();
    }
    return { types, code };
  } finally {
    workspace.dispose();
  }
}

describe('blocks handed over from the Mats page', () => {
  it('read back what was written, and nothing else', () => {
    expect(readIncoming(incomingData('Path 1', steps))).toEqual({
      from: 'mats',
      name: 'Path 1',
      steps,
    });
    expect(readIncoming(null)).toBeNull();
    expect(readIncoming('not json')).toBeNull();
    expect(readIncoming(JSON.stringify({ from: 'mats', steps: [] }))).toBeNull();
    expect(
      readIncoming(JSON.stringify({ from: 'mats', steps: [{ kind: 'turn', degrees: 1.5 }] })),
    ).toBeNull();
    expect(
      readIncoming(JSON.stringify({ from: 'mats', steps: [{ kind: 'jump', mm: 10 }] })),
    ).toBeNull();
    expect(readIncoming(JSON.stringify({ from: 'elsewhere', steps }))).toBeNull();
  });

  it('become the simple blocks, which make the same moves in Python and compile', async () => {
    expect(TURN_SHADOW).toBe(SHADOW.turn);
    const { types, code } = await blocksOf(stepsToBlocks(steps)!);
    expect(types).toEqual([
      'mp_program',
      'mp_move',
      'math_number',
      'mp_move_turn',
      'mp_turn_angle',
      'mp_move',
      'math_number',
    ]);
    expect(code).toMatch(
      /robot\.straight\(600\)\n\s*robot\.turn\(-90\)\n\s*robot\.straight\(300\)/,
    );
  });

  it('take backward drives, waits and speeds too, as their own blocks', async () => {
    expect(PERCENT_SHADOW).toBe(SHADOW.percent);
    const more = [
      { kind: 'speed', percent: 60 },
      { kind: 'straight', mm: -300 },
      { kind: 'wait', seconds: 1.5 },
      { kind: 'turn', degrees: 180 },
    ] as const;
    expect(readIncoming(incomingData('More', more))?.steps).toEqual(more);
    for (const bad of [
      { kind: 'speed', percent: 1.5 },
      { kind: 'speed', percent: 101 },
      { kind: 'wait', seconds: -1 },
      { kind: 'wait', seconds: 'long' },
      { kind: 'straight', mm: 0 },
      { kind: 'turn', degrees: 361 },
    ]) {
      expect(
        readIncoming(JSON.stringify({ from: 'mats', steps: [bad] })),
        JSON.stringify(bad),
      ).toBeNull();
    }
    const { types, code } = await blocksOf(stepsToBlocks(more)!);
    expect(types).toEqual([
      'mp_program',
      'mp_move_speed',
      'mp_percent',
      'mp_move',
      'math_number',
      'mp_wait_seconds',
      'math_number',
      'mp_move_turn',
      'mp_turn_angle',
    ]);
    expect(code).toMatch(
      /set_movement_speed\(60\)\n\s*robot\.straight\(-300\)\n\s*wait\(1500\)\n\s*robot\.turn\(180\)/,
    );
  });

  it('take “set the line” and “move … until … sees …” (ADR 0021), as those blocks', async () => {
    const finding = [
      { kind: 'line', onLine: 8.5, onMat: 92 },
      { kind: 'untilLine', backward: false, port: 'C', target: 'LINE' },
      { kind: 'untilLine', backward: true, port: 'D', target: 'RED' },
    ] as const;
    expect(readIncoming(incomingData('Find', finding))?.steps).toEqual(finding);
    for (const bad of [
      { kind: 'line', onLine: 120, onMat: 90 },
      { kind: 'untilLine', backward: false, port: 'G', target: 'LINE' },
      { kind: 'untilLine', backward: false, port: 'C', target: 'PURPLE' },
      { kind: 'untilLine', port: 'C', target: 'LINE' },
    ]) {
      expect(
        readIncoming(JSON.stringify({ from: 'mats', steps: [bad] })),
        JSON.stringify(bad),
      ).toBeNull();
    }
    const { types, code } = await blocksOf(stepsToBlocks(finding)!);
    expect(types).toEqual([
      'mp_program',
      'mp_line_set',
      'math_number',
      'math_number',
      'mp_move_until',
      'mp_move_until',
    ]);
    expect(code).toMatch(
      /set_line\(8\.5, 92\)\n\s*drive_until_line\(colour_sensor_c, 1\)\n\s*drive_until_color\(colour_sensor_d, -1, Color\.RED\)/,
    );
    expect(describeSteps(finding, english)).toBe('searches for the line');
  });

  it('take “follow the line” (ADR 0021, 14d), as its two blocks', async () => {
    const following = [
      { kind: 'line', onLine: 9, onMat: 91 },
      { kind: 'follow', port: 'C', edge: 'LEFT', mm: 400 },
      { kind: 'followUntil', port: 'C', edge: 'RIGHT', stopPort: 'D' },
    ] as const;
    expect(readIncoming(incomingData('Follow', following))?.steps).toEqual(following);
    for (const bad of [
      { kind: 'follow', port: 'C', edge: 'UP', mm: 400 },
      { kind: 'follow', port: 'C', edge: 'LEFT', mm: 0 },
      { kind: 'followUntil', port: 'C', edge: 'LEFT', stopPort: 'X' },
    ]) {
      expect(
        readIncoming(JSON.stringify({ from: 'mats', steps: [bad] })),
        JSON.stringify(bad),
      ).toBeNull();
    }
    const { types, code } = await blocksOf(stepsToBlocks(following)!);
    expect(types).toEqual([
      'mp_program',
      'mp_line_set',
      'math_number',
      'math_number',
      'mp_follow_line',
      'math_number',
      'mp_follow_line_until',
    ]);
    expect(code).toMatch(
      /set_line\(9, 91\)\n\s*follow_line\(colour_sensor_c, 1, 400\)\n\s*follow_line_until\(colour_sensor_c, -1, colour_sensor_d\)/,
    );
    expect(describeSteps(following, english)).toBe('line following');
  });

  it('take “follow the line between …” (ADR 0021, amendment), as its two blocks', async () => {
    const between = [
      { kind: 'line', onLine: 9, onMat: 91 },
      { kind: 'followBetween', leftPort: 'C', rightPort: 'D', mm: 400 },
      { kind: 'followBetweenUntil', leftPort: 'C', rightPort: 'D' },
    ] as const;
    expect(readIncoming(incomingData('Between', between))?.steps).toEqual(between);
    expect(
      readIncoming(
        JSON.stringify({
          from: 'mats',
          steps: [{ kind: 'followBetween', leftPort: 'C', rightPort: 'D', mm: 0 }],
        }),
      ),
    ).toBeNull();
    const { types, code } = await blocksOf(stepsToBlocks(between)!);
    expect(types).toEqual([
      'mp_program',
      'mp_line_set',
      'math_number',
      'math_number',
      'mp_follow_between',
      'math_number',
      'mp_follow_between_until',
    ]);
    expect(code).toMatch(
      /follow_between\(colour_sensor_c, colour_sensor_d, 400\)\n\s*follow_between_until\(colour_sensor_c, colour_sensor_d\)/,
    );
    expect(describeSteps(between, english)).toBe('line following');
  });

  it('take “line up on the line” (ADR 0021, 14c), as its block', async () => {
    const lining = [
      { kind: 'line', onLine: 9, onMat: 91 },
      { kind: 'lineUp', backward: false, leftPort: 'C', rightPort: 'D' },
    ] as const;
    expect(readIncoming(incomingData('Line up', lining))?.steps).toEqual(lining);
    expect(
      readIncoming(
        JSON.stringify({
          from: 'mats',
          steps: [{ kind: 'lineUp', backward: false, leftPort: 'Q', rightPort: 'D' }],
        }),
      ),
    ).toBeNull();
    const { types, code } = await blocksOf(stepsToBlocks(lining)!);
    expect(types).toEqual([
      'mp_program',
      'mp_line_set',
      'math_number',
      'math_number',
      'mp_line_up',
    ]);
    expect(code).toMatch(/set_line\(9, 91\)\n\s*line_up\(colour_sensor_c, colour_sensor_d, 1\)/);
    expect(describeSteps(lining, english)).toBe('lining up on the line');
  });

  it('take “square up on the wall” (ADR 0021, 14a), as its block', async () => {
    const squaring = [
      { kind: 'straight', mm: -320 },
      { kind: 'wall', forward: false, seconds: 1 },
      { kind: 'wall', forward: true, seconds: 1.5 },
    ] as const;
    expect(readIncoming(incomingData('Wall', squaring))?.steps).toEqual(squaring);
    for (const bad of [
      { kind: 'wall', forward: 'yes', seconds: 1 },
      { kind: 'wall', forward: false, seconds: 0 },
      { kind: 'wall', forward: false, seconds: 30 },
    ]) {
      expect(
        readIncoming(JSON.stringify({ from: 'mats', steps: [bad] })),
        JSON.stringify(bad),
      ).toBeNull();
    }
    const { types, code } = await blocksOf(stepsToBlocks(squaring)!);
    expect(types).toEqual([
      'mp_program',
      'mp_move',
      'math_number',
      'mp_square_wall',
      'math_number',
      'mp_square_wall',
      'math_number',
    ]);
    expect(code).toMatch(
      /robot\.straight\(-320\)\n\s*square_on_wall\(-1, 1000\)\n\s*square_on_wall\(1, 1500\)/,
    );
    expect(describeSteps(squaring, english)).toBe('a move and squaring up on a wall');
  });

  it('say what they are on the Blocks page', () => {
    expect(describeSteps(steps, english)).toBe('moves and a turn');
    expect(
      describeSteps(
        [
          { kind: 'straight', mm: 10 },
          { kind: 'wait', seconds: 1 },
          { kind: 'wait', seconds: 1 },
          { kind: 'speed', percent: 50 },
        ],
        english,
      ),
    ).toBe('a move, waits and a speed');
    expect(describeSteps(steps, thai)).toBe('การเดิน และการเลี้ยว');
    expect(describeSteps([{ kind: 'turn', degrees: 90 }], english)).toBe('a turn');
  });
});
