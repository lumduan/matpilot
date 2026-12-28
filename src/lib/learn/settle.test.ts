/**
 * "Too hot! Too cold!" (project 10, ./projects/too-hot-too-cold.ts): its goal, `stays`, the robot
 * came to a zone and settled there; and the pipe, a stack the level gives that the child cannot
 * change (`locked`). Here on runs made by hand; levels.test.ts runs the levels' own.
 */
import * as Blockly from 'blockly/core';
import { beforeAll, describe, expect, it } from 'vitest';
import { loadWorkspace, registerBlocks } from '../blocks/register';
import type { Frame } from '../sim/engine';
import type { SimResult } from '../sim/runner';
import { checkRun, settledIn, type Outline } from './check';
import { solutionWorkspace, startWorkspace, type Goal } from './level';
import { TOO_HOT_TOO_COLD } from './projects/too-hot-too-cold';
import { unlocked, type BlockState, type WorkspaceState } from './program';

/** The claw robot's outline, mm (../robots/shape.ts). */
const OUTLINE: Outline = { minX: -92, maxX: 91.6, minY: -63, maxY: 63 };
const level = TOO_HOT_TOO_COLD.levels[0]!;
const green = level.scene.zones.find((zone) => zone.id === 'green')!;
const IN = green.xMm + 50;
const BEFORE = green.xMm - 50;
const AFTER = green.xMm + green.widthMm + 50;

/** A robot standing at each place for so many seconds, one frame a tenth of a second. */
function run(...stands: readonly (readonly [x: number, seconds: number])[]): SimResult {
  const frames: Frame[] = [];
  for (const [xMm, seconds] of stands) {
    for (let k = 0; k < seconds * 10; k++) {
      frames.push({ t: frames.length * 100, pose: { xMm, yMm: 200, headingDeg: 0 } });
    }
  }
  const last = frames.at(-1)!;
  frames.push({ ...last, t: frames.length * 100 });
  return {
    frames,
    events: [],
    end: { reason: 'time' },
    timeMs: frames.at(-1)!.t,
    sensorsMissing: [],
    wallContacts: [],
    physics: null,
    programDrive: null,
  };
}

describe('settledIn', () => {
  it('says when the robot came, and since when it has stood still there', () => {
    expect(settledIn(green, run([BEFORE, 1]).frames)).toEqual({ came: null, settled: null });
    expect(settledIn(green, run([BEFORE, 1], [IN, 2]).frames)).toEqual({
      came: 1000,
      settled: 1000,
    });
    expect(settledIn(green, run([BEFORE, 1], [IN, 2], [AFTER, 1]).frames)).toEqual({
      came: 1000,
      settled: null,
    });
    // To and fro, and a robot that still moved inside the zone: from when it stood still.
    expect(settledIn(green, run([IN, 1], [AFTER, 1], [IN, 1]).frames)).toEqual({
      came: 0,
      settled: 2000,
    });
    expect(settledIn(green, run([IN - 30, 2], [IN, 1]).frames)).toEqual({ came: 0, settled: 2000 });
  });
});

describe('the stays goal', () => {
  const goal: Goal = { kind: 'stays', zone: 'green', seconds: 3 };
  const said = (result: SimResult) =>
    checkRun(level, result, { blocks: [], loose: 0, hasStart: true }, OUTLINE, {
      label: 'The mat',
      scene: level.scene,
      goals: [goal],
    }).goals.map((each) => [each.ok, each.message]);

  it('passes a robot that settled in the zone, its last seconds counted to the end', () => {
    expect(said(run([BEFORE, 2], [IN, 3]))).toEqual([
      [true, 'The robot came to the green area and stayed there.'],
    ]);
    // In and out first, then settled.
    expect(said(run([IN, 1], [AFTER, 1], [IN, 4]))[0]![0]).toBe(true);
  });

  it('says what went wrong: never there, only crossed it, or settled too late', () => {
    expect(said(run([BEFORE, 9]))).toEqual([[false, 'The robot never came to the green area.']]);
    expect(said(run([BEFORE, 2], [IN, 5], [AFTER, 2]))).toEqual([
      [
        false,
        'The robot came to the green area after 2.0 s, but it did not stay: it must stand still there for the last 3 s.',
      ],
    ]);
    expect(said(run([BEFORE, 7], [IN, 2]))).toEqual([
      [
        false,
        'The robot settled in the green area too late, after 7.0 s: it must stand still there for the last 3 s.',
      ],
    ]);
  });

  it('says nothing of the time being up: these programs run for ever on purpose', () => {
    const shape = { blocks: [], loose: 0, hasStart: true };
    const checked = (result: SimResult) => checkRun(level, result, shape, OUTLINE);
    expect(checked(run([BEFORE, 9])).endedSaid).toEqual([]);
    // How else a run ends is still said.
    const broken = { ...run([BEFORE, 1]), end: { reason: 'error', message: 'no' } } as SimResult;
    expect(checked(broken).endedSaid.map((said) => said.key)).toEqual(['check.error']);
  });
});

/** Every block of a stack, its shadows too. */
function all(block: BlockState | undefined): BlockState[] {
  if (!block) return [];
  const inside = Object.values(block.inputs ?? {}).flatMap((input) => [
    ...all(input.block),
    ...all(input.shadow),
  ]);
  return [block, ...inside, ...all(block.next?.block)];
}

describe('the pipe, a stack that cannot be changed', () => {
  beforeAll(() => registerBlocks());
  const start = startWorkspace(level);

  it('stands under the program, with room for the whole solution', () => {
    // About 46 for a block, 64 for an "if" with its question, and 30 for the foot of what holds
    // others: measured on the page (2026-12-26).
    const height = (block: BlockState | undefined): number => {
      if (!block) return 0;
      const inside = Object.entries(block.inputs ?? {})
        .filter(([name]) => name.startsWith('DO'))
        .map(([, input]) => height(input.block) + 30);
      return (
        (block.type === 'controls_if' ? 64 : 46) +
        inside.reduce((sum, each) => sum + each, 0) +
        height(block.next?.block)
      );
    };
    for (const each of TOO_HOT_TOO_COLD.levels) {
      const tops = solutionWorkspace(each).blocks!.blocks!;
      const [program, pipe] = [tops[0]!, tops[1]!];
      expect(pipe.type, each.id).toBe('mp_when');
      expect(pipe.y! - 40, each.id).toBeGreaterThan(program.y! + height(program));
    }
  });

  it('stays locked through the editor: each block fixed, the stack free to be dragged aside', () => {
    const workspace = new Blockly.Workspace();
    loadWorkspace(workspace, start);
    const hat = workspace.getBlocksByType('mp_when', false)[0]!;
    const blocks = hat.getDescendants(false);
    expect(blocks.length).toBeGreaterThan(8);
    expect(hat.isMovable()).toBe(true);
    for (const block of blocks) {
      expect(block.isDeletable(), block.type).toBe(false);
      expect(block.isEditable(), block.type).toBe(false);
      if (block !== hat) expect(block.isMovable(), block.type).toBe(false);
    }
    // The child's own blocks are free.
    const own = workspace
      .getBlocksByType('mp_forever', false)
      .find((each) => !blocks.includes(each));
    expect(own?.isMovable() && own.isDeletable() && own.isEditable()).toBe(true);
    // Saved and opened again, as the page keeps a level's program.
    const again = Blockly.serialization.workspaces.save(workspace) as WorkspaceState;
    const when = again.blocks!.blocks!.find((block) => block.type === 'mp_when')!;
    expect(all(when).filter((block) => block.editable !== false)).toEqual([]);
    workspace.dispose();
  });

  it('is free on the Blocks page', () => {
    const free = unlocked(start);
    expect(JSON.stringify(free)).not.toMatch(/"(deletable|movable|editable)"/);
    const types = (state: WorkspaceState) =>
      (state.blocks?.blocks ?? []).flatMap((top) => all(top).map((block) => block.type));
    expect(types(free)).toEqual(types(start));
  });
});
