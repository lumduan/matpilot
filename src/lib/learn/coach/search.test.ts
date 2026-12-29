/**
 * The search's rules, on a robot of arithmetic: every block takes a second, and nothing drifts or
 * stops it. Real runs are in ./places.test.ts.
 */
import { describe, expect, it } from 'vitest';
import type { Pose } from '../../sim/engine';
import { busyRun } from '../../sim/run';
import type { SimInput, SimResult } from '../../sim/runner';
import { move, repeat, turn } from '../blocks';
import type { TrialRun } from '../check';
import { levelTrials, type Level } from '../level';
import { ALL_LEVELS } from '../projects';
import { programWorkspace, type BlockState, type WorkspaceState } from '../program';
import {
  isLoop,
  numberIn,
  numbersIn,
  programBlocks,
  treeOf,
  withChoice,
  type Node,
} from './blocks';
import { distanceTo } from './look';
import {
  SEARCH_LIMITS,
  findPlaces,
  readOwnRun,
  type SearchLimits,
  type SearchTools,
  type Tried,
  type TryOptions,
} from './search';

const levelOf = (id: string) => ALL_LEVELS.find((level) => level.id === id)!;
/** 1-3: the Yellow house is up and to the right of the start. */
const corner = levelOf('moves-3');

const program = (...blocks: BlockState[]) =>
  programWorkspace(blocks.map((block, index) => ({ ...block, id: `b${index + 1}` })));
const named = (block: BlockState, id: string): BlockState => ({ ...block, id });

/** Where the robot of arithmetic is after a block. */
function after(pose: Pose, block: BlockState): Pose {
  const number = numberIn(block);
  if (!number) return pose;
  if (number.kind === 'angle') return { ...pose, headingDeg: pose.headingDeg - number.value };
  const facing = (pose.headingDeg * Math.PI) / 180;
  const far = number.value * (block.fields?.DIRECTION === 'BACKWARD' ? -1 : 1);
  return {
    ...pose,
    xMm: pose.xMm + far * Math.cos(facing),
    yMm: pose.yMm + far * Math.sin(facing),
  };
}

/** Runs a program; `physics` moves the end `shift` mm, as if something stood in the way. */
function runPlain(level: Level, state: WorkspaceState, physics = false, shift = 0): Tried {
  const trial = levelTrials(level)[0]!;
  const frames = [{ t: 0, pose: level.start as Pose }];
  const starts: { blockId: string; timeMs: number }[] = [];
  const now = () => (frames.length - 1) * 1000;
  const run = (nodes: readonly Node[]) => {
    for (const { block, mouths } of nodes) {
      const mark = () => starts.push({ blockId: block.id!, timeMs: now() });
      mark();
      if (!isLoop(block.type)) {
        frames.push({ t: now() + 1000, pose: after(frames.at(-1)!.pose, block) });
        continue;
      }
      // As the simulation: a loop is noted again at the end of each round.
      for (let round = 0; round < numbersIn(block)[0]!.value; round += 1) {
        run(mouths[0]!.nodes);
        mark();
      }
    }
  };
  run(treeOf(state)[0]!.mouths[0]!.nodes);
  if (physics && shift) {
    const last = frames.at(-1)!;
    frames[frames.length - 1] = { ...last, pose: { ...last.pose, xMm: last.pose.xMm + shift } };
  }
  const goals = trial.goals.map((goal) => {
    const zone = trial.scene.zones.find((each) => 'zone' in goal && each.id === goal.zone);
    if (!zone) return { goal, ok: true, message: '', said: { key: 'x' } };
    const near = Math.min(
      ...frames
        .slice(goal.kind === 'visit' ? 0 : -1)
        .map(({ pose }) => distanceTo(zone, pose.xMm, pose.yMm)),
    );
    return { goal, ok: goal.kind === 'avoid' || near === 0, message: '', said: { key: 'x' } };
  });
  const result: SimResult = {
    ...busyRun({ start: level.start } as SimInput),
    frames,
    end: { reason: 'finished' },
    timeMs: now(),
  };
  const passed = goals.every((goal) => goal.ok);
  const done = { trial, result, verdict: { passed, goals } } as unknown as TrialRun;
  return { passed, run: done, starts };
}

interface Asked {
  readonly state: WorkspaceState;
  readonly options: TryOptions;
}

/** A search on the robot of arithmetic: what it asked for, and what it found. */
async function searched(
  level: Level,
  state: WorkspaceState,
  {
    limits = SEARCH_LIMITS,
    tools = {},
    run,
  }: {
    limits?: SearchLimits;
    tools?: Partial<SearchTools>;
    run?: (asked: Asked) => Tried | null;
  } = {},
) {
  const asked: Asked[] = [];
  const all: SearchTools = {
    now: () => 0,
    ...tools,
    run: async (each, options) => {
      asked.push({ state: each, options });
      return run && !options.steps ? run(asked.at(-1)!) : runPlain(level, each, options.physics);
    },
  };
  const own = await readOwnRun(state, runPlain(level, state, true).run, all, limits);
  const found = own && (await findPlaces(level, state, own, all, limits));
  return { own, found, tries: asked.filter(({ options }) => !options.steps), asked };
}

/** Nothing ever passes. */
const never = (level: Level) => (asked: Asked) => ({
  ...runPlain(level, asked.state),
  passed: false,
});

describe('finding the place (ADR 0039)', () => {
  it('finds the turn that goes the wrong way, and hands over its block, idea and moment', async () => {
    const { found, own } = await searched(corner, program(turn(45), move(570)));
    expect(found!.places).toEqual([
      { blockId: 'b1', idea: 'turn', moment: { timeMs: 0, when: 'before' } },
    ]);
    expect(found!.ended).toBe('all');
    expect(own!.spells).toEqual([
      { blockId: 'b1', startMs: 0, endMs: 1000 },
      { blockId: 'b2', startMs: 1000, endMs: 2000 },
    ]);
  });

  it.each([
    ['distance', [turn(-45), move(200)], 'b2', 'after'],
    ['angle', [turn(-10), move(570)], 'b1', 'before'],
    ['direction', [turn(-45), move(570, 'BACKWARD')], 'b2', 'before'],
    ['order', [move(570), turn(-45)], 'b1', 'before'],
    ['choice', [turn(-45), withChoice(move(570), 'UNIT', 'SECONDS')], 'b2', 'after'],
    ['missing', [turn(-45)], 'b1', 'after'],
  ] as const)('names the idea: %s', async (idea, blocks, blockId, when) => {
    const { found } = await searched(corner, program(...blocks));
    expect(found!.places.find((place) => place.blockId === blockId)).toMatchObject({
      idea,
      moment: { when },
    });
  });

  /** 2-1: a square to drive around, back to the start. */
  const square = levelOf('loops-1');
  const around = (times: number, ...inside: BlockState[]) =>
    program(
      repeat(
        times,
        inside.map((block, index) => named(block, `in${index + 1}`)),
      ),
    );

  it.each([
    ['times', around(3, move(350), turn(-90)), 'b1', { timeMs: 6000, when: 'after' }],
    ['turn', around(4, move(350), turn(90)), 'in2', { timeMs: 1000, when: 'before' }],
    ['distance', around(4, move(100), turn(-90)), 'in1', { timeMs: 1000, when: 'after' }],
    [
      'inside',
      programWorkspace([named(repeat(4, [named(move(350), 'in1')]), 'b1'), named(turn(-90), 'b2')]),
      'b2',
      { timeMs: 4000, when: 'before' },
    ],
  ] as const)('looks inside a loop: %s', async (idea, state, blockId, moment) => {
    const { found } = await searched(square, state);
    expect(found!.places).toContainEqual({ blockId, idea, moment });
  });

  it('shows the round where a block first made a difference, and never a moment in between', async () => {
    const { own, found } = await searched(square, around(4, move(350), turn(90)));
    const turns = own!.spells.filter((spell) => spell.blockId === 'in2');
    expect(turns.map((spell) => spell.startMs)).toEqual([1000, 3000, 5000, 7000]);
    expect(own!.spells.find((spell) => spell.blockId === 'b1')).toEqual({
      blockId: 'b1',
      startMs: 0,
      endMs: 8000,
      rounds: [2000, 4000, 6000, 8000],
    });
    for (const { blockId, moment } of found!.places) {
      expect(own!.spells.some((spell) => spell.blockId === blockId)).toBe(true);
      expect(moment.timeMs % 1000).toBe(0);
    }
  });

  it('puts a block in only when no change to one that is there passes', async () => {
    const wrongTurn = await searched(corner, program(turn(45), move(570)));
    expect(wrongTurn.tries.every(({ state }) => programBlocks(state).length <= 2)).toBe(true);
    const oneBlock = await searched(corner, program(turn(-45)));
    expect(oneBlock.found!.places.every((place) => place.idea === 'missing')).toBe(true);
    const lengths = oneBlock.tries.map(({ state }) => programBlocks(state).length);
    // First the block that is there, then one more, and never the other way round.
    expect(lengths.indexOf(2)).toBe(lengths.filter((length) => length < 2).length);
  });

  it('tries no program twice', async () => {
    const { tries } = await searched(corner, program(turn(90), move(100), turn(-90)), {
      run: never(corner),
    });
    const seen = tries.map(({ state }) =>
      JSON.stringify(programBlocks(state), (key, value: unknown) =>
        key === 'id' ? undefined : value,
      ),
    );
    expect(new Set(seen).size).toBe(seen.length);
  });

  it('stops at 40 changes', async () => {
    const zigzag = levelOf('moves-10');
    const { found, tries } = await searched(zigzag, program(...zigzag.solution.slice(0, 7)), {
      run: never(zigzag),
    });
    expect(tries).toHaveLength(40);
    expect(found).toMatchObject({ places: [], changes: 40, ended: 'changes' });
  });

  it('stops at 20 seconds, and gives each try a small limit of its own', async () => {
    let now = 0;
    const { found, tries } = await searched(corner, program(turn(90), move(100)), {
      tools: { now: () => now },
      run: (asked) => {
        now += 3000;
        return never(corner)(asked);
      },
    });
    expect(found!.ended).toBe('time');
    expect(tries).toHaveLength(7);
    expect(tries.map(({ options }) => options.limitMs)).toEqual([
      4000, 4000, 4000, 4000, 4000, 4000, 2000,
    ]);
  });

  it('ends at once when Run is pressed or a block is changed', async () => {
    const stop = new AbortController();
    let runs = 0;
    const { found, tries } = await searched(corner, program(turn(90), move(100)), {
      tools: { signal: stop.signal },
      run: () => {
        runs += 1;
        if (runs < 3) return null;
        // As `runOnMat` does when its signal is aborted.
        stop.abort();
        throw new Error('The run was stopped.');
      },
    });
    expect(found).toMatchObject({ places: [], ended: 'stopped' });
    expect(tries).toHaveLength(3);
  });

  it('goes on after a change that hangs or cannot be run', async () => {
    let runs = 0;
    const { found } = await searched(corner, program(turn(45), move(570)), {
      run: ({ state }) => {
        runs += 1;
        if (runs === 1) return null;
        const tried = runPlain(corner, state);
        if (runs > 2) return tried;
        const result = busyRun({ start: corner.start } as SimInput);
        return { ...tried, passed: false, run: { ...tried.run, result } };
      },
    });
    expect(found!.places.length).toBeGreaterThan(0);
  });

  it('leaves the physics engine out only when the child’s own run ends the same without it', async () => {
    const plain = await searched(corner, program(turn(45), move(570)));
    expect(plain.asked.every(({ options }) => !options.physics)).toBe(true);

    const state = program(turn(45), move(570));
    const asked: boolean[] = [];
    const tools: SearchTools = {
      now: () => 0,
      run: async (each, options) => {
        asked.push(options.physics);
        return runPlain(corner, each, options.physics, 40);
      },
    };
    const own = await readOwnRun(state, runPlain(corner, state, true, 40).run, tools);
    expect(own!.physics).toBe(true);
    await findPlaces(corner, state, own!, tools);
    expect(asked.slice(0, 2)).toEqual([false, true]);
    expect(asked.slice(1).every(Boolean)).toBe(true);
  });

  it('knows nothing when the child’s own run cannot be run again', async () => {
    const tools: SearchTools = { now: () => 0, run: async () => null };
    const state = program(move(100));
    expect(await readOwnRun(state, runPlain(corner, state).run, tools)).toBeNull();
  });
});
