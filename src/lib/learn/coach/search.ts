/**
 * Finding the place to look at (ADR 0039, "How it finds the place"): small changes to the child's
 * own program, one at a time, each run on the level's mat, to see where one of them would pass the
 * level's goals.
 *
 * **What leaves this file is a `Place`: a block, a kind of idea and a moment of the child's own
 * run.** The change that passed, with its number, stays in here: the helper cannot say what it was
 * never given. And this file never reads the level's solution, its hints or its best number of
 * blocks (search.test.ts makes them throw), so it follows whatever way the child chose.
 *
 * The order of the changes and the sums for a number are the ones the ADR measured.
 */
import type { Pose } from '../../sim/engine';
import type { SimResult } from '../../sim/runner';
import { momentAt } from '../../sim/stepping';
import type { GoalResult, TrialRun } from '../check';
import type { Level, Trial } from '../level';
import type { BlockState, WorkspaceState } from '../program';
import {
  blocksKey,
  numberIn,
  programBlocks,
  withBlocks,
  withChoice,
  withNumber,
  type NumberKind,
} from './blocks';
import { distanceTo, middleOf, zoneToReach } from './look';

/**
 * The kinds of idea a place can be about: which way it turns, how much it turns, forward or
 * backward, how far, the order, a choice on a menu, a block too many, a block missing.
 */
export const IDEAS = [
  'turn',
  'angle',
  'direction',
  'distance',
  'order',
  'choice',
  'extra',
  'missing',
] as const;
export type Idea = (typeof IDEAS)[number];

/** A moment of the child's own run: as a block is about to start, or has just finished. */
export interface Moment {
  readonly timeMs: number;
  readonly when: 'before' | 'after';
}

/** A place worth looking at. All that the search hands over. */
export interface Place {
  readonly blockId: string;
  readonly idea: Idea;
  readonly moment: Moment;
}

/** When a block of the child's own run started and ended. */
export interface Spell {
  readonly blockId: string;
  readonly startMs: number;
  readonly endMs: number;
}

export interface SearchLimits {
  /** Changes tried, and the time for all of them (D4). */
  readonly changes: number;
  readonly timeMs: number;
  /** One change's run: an empty "forever" would go round until something stops it. */
  readonly tryMs: number;
}
export const SEARCH_LIMITS: SearchLimits = { changes: 40, timeMs: 20_000, tryMs: 4_000 };

/** A program run on the level's mats, until the first one it does not pass. */
export interface Tried {
  readonly passed: boolean;
  /** The first version of the mat that it did not pass, or the last one. */
  readonly run: TrialRun;
  /** With `steps`: when each block started, ms, in order. */
  readonly starts: readonly { readonly blockId: string; readonly timeMs: number }[];
}

export interface TryOptions {
  /** With the physics engine, as the page's own run. */
  readonly physics: boolean;
  /** Note when each block starts (ADR 0028). */
  readonly steps: boolean;
  /** Stop the run after this much real time. */
  readonly limitMs: number;
}

export interface SearchTools {
  /** Runs a program (./try.ts), or `null` for one that cannot be made or run. */
  readonly run: (state: WorkspaceState, options: TryOptions) => Promise<Tried | null>;
  readonly now: () => number;
  /** Run was pressed, or a block changed: the search ends at once. */
  readonly signal?: AbortSignal;
  /** Told of each place as it is found. */
  readonly onPlace?: (place: Place) => void;
}

/** The child's own run, looked at block by block: nothing of a change is in it. */
export interface OwnRun {
  readonly run: TrialRun;
  /** The blocks that ran, in order. */
  readonly spells: readonly Spell[];
  /** The changes are run with the physics engine too. */
  readonly physics: boolean;
  /** When the work began: its limit of time counts from here. */
  readonly beganAt: number;
}

export interface Found {
  /** Where a change passes, in the order of the program; none when nothing did. */
  readonly places: readonly Place[];
  /** How many changes were tried, and why it ended. */
  readonly changes: number;
  readonly ended: 'all' | 'changes' | 'time' | 'stopped';
}

type TimedPose = Pose & { readonly timeMs: number };

/** The point of a run to bring to a place, and how far the run was from passing (0: passed). */
interface Miss {
  readonly score: number;
  readonly focus: {
    readonly timeMs: number;
    readonly xMm: number;
    readonly yMm: number;
    readonly to: { readonly xMm: number; readonly yMm: number };
  } | null;
}

/** How far a run was from passing, from the goals it missed. */
function missOf(result: SimResult, goals: readonly GoalResult[], trial: Trial): Miss {
  const last = result.frames.at(-1);
  let score = result.end.reason === 'finished' ? 0 : 0.5;
  let focus: Miss['focus'] = null;
  for (const { goal, ok } of goals) {
    if (ok) continue;
    const zone = zoneToReach(goal, trial);
    if (!zone || !last) {
      score += 0.3;
      continue;
    }
    // A place to end in: the last moment. A flag to pass: the moment it came nearest.
    const middle = middleOf(zone);
    let at = last;
    if (goal.kind === 'visit') {
      let near = Infinity;
      for (const frame of result.frames) {
        const far = Math.hypot(frame.pose.xMm - middle.xMm, frame.pose.yMm - middle.yMm);
        if (far < near) {
          near = far;
          at = frame;
        }
      }
    }
    const { xMm, yMm } = at.pose;
    score += 0.05 + distanceTo(zone, xMm, yMm) / 1000;
    focus ??= { timeMs: at.t, xMm, yMm, to: middle };
  }
  return { score, focus };
}

const normal = (degrees: number) => (((degrees % 360) + 540) % 360) - 180 || 0;

/**
 * The number that would bring the run's point to its place, were everything else the same: a move
 * longer or shorter along the way the robot faced, or a turn about where it stood. `null` when no
 * number would.
 */
function solved(
  kind: NumberKind,
  value: number,
  /** 1 forward, -1 backward. */
  way: number,
  from: TimedPose,
  focus: NonNullable<Miss['focus']>,
): number | null {
  if (from.timeMs >= focus.timeMs) return null;
  if (kind === 'mm') {
    const facing = (from.headingDeg * Math.PI) / 180;
    const along =
      ((focus.to.xMm - focus.xMm) * Math.cos(facing) +
        (focus.to.yMm - focus.yMm) * Math.sin(facing)) *
      way;
    const next = Math.round((value + along) / 5) * 5;
    return next > 0 && next <= MOST_MM ? next : null;
  }
  if (Math.hypot(focus.xMm - from.xMm, focus.yMm - from.yMm) < 30) return null;
  const now = Math.atan2(focus.yMm - from.yMm, focus.xMm - from.xMm);
  const then = Math.atan2(focus.to.yMm - from.yMm, focus.to.xMm - from.xMm);
  // The block turns clockwise for a positive number, the mat's angles go the other way.
  return Math.round(normal(value - normal(((then - now) * 180) / Math.PI)));
}
const MOST_MM = 3000;

/** The other numbers worth a try, when working it out did not help. */
const otherNumbers = (kind: NumberKind, value: number): number[] =>
  kind === 'angle'
    ? [Math.sign(value || 1) * 90, Math.sign(value || 1) * 45, -90]
    : [value * 0.75, value * 1.5, value * 0.5, value * 2].map((each) => Math.round(each));

/** What a changed number is about. */
const numberIdea = (kind: NumberKind, from: number, to: number): Idea =>
  kind === 'mm' ? 'distance' : Math.sign(from) * Math.sign(to) < 0 ? 'turn' : 'angle';

/** Whether two runs ended in the same place, with the same goals reached. */
function sameEnd(a: TrialRun, b: TrialRun): boolean {
  const [p, q] = [a, b].map((run) => run.result.frames.at(-1)?.pose);
  return (
    p !== undefined &&
    q !== undefined &&
    a.verdict.passed === b.verdict.passed &&
    a.verdict.goals.every((goal, index) => goal.ok === b.verdict.goals[index]?.ok) &&
    Math.hypot(p.xMm - q.xMm, p.yMm - q.yMm) < 1
  );
}

/** One change to the program: the list of blocks after it, and the places it is about. */
interface Change {
  readonly blocks: readonly BlockState[];
  readonly at: readonly (Omit<Place, 'moment'> & Pick<Moment, 'when'>)[];
}

/** Runs a program within the limits; `null` when it could not be run. */
async function runWithin(
  program: WorkspaceState,
  options: Omit<TryOptions, 'limitMs'>,
  beganAt: number,
  tools: SearchTools,
  limits: SearchLimits,
): Promise<Tried | null> {
  const left = limits.timeMs - (tools.now() - beganAt);
  if (left <= 0 || tools.signal?.aborted) return null;
  try {
    return await tools.run(program, { ...options, limitMs: Math.min(limits.tryMs, left) });
  } catch (error) {
    if (!tools.signal?.aborted) console.warn('A change could not be tried.', error);
    return null;
  }
}

/**
 * The child's own run again, with the moment each block started. `child` is the run the child saw.
 * Without the physics engine, which takes most of a run's time, where nothing can be pushed and
 * the run ends the same without it. `null` when it could not be run.
 */
export async function readOwnRun(
  state: WorkspaceState,
  child: TrialRun,
  tools: SearchTools,
  limits: SearchLimits = SEARCH_LIMITS,
): Promise<OwnRun | null> {
  const beganAt = tools.now();
  const pushes = child.trial.scene.parcels.length > 0;
  for (const physics of pushes ? [true] : [false, true]) {
    const own = await runWithin(state, { physics, steps: true }, beganAt, tools, limits);
    if (!own || !sameEnd(own.run, child)) continue;
    const { starts, run } = own;
    return {
      run,
      spells: starts.map(({ blockId, timeMs }, index) => ({
        blockId,
        startMs: timeMs,
        endMs: starts[index + 1]?.timeMs ?? run.result.timeMs,
      })),
      physics,
      beganAt,
    };
  }
  return null;
}

/**
 * Tries small changes to a program that did not pass (`own`, from `readOwnRun`), until every one
 * is tried or a limit is reached.
 */
export async function findPlaces(
  level: Pick<Level, 'blocks'>,
  state: WorkspaceState,
  own: OwnRun,
  tools: SearchTools,
  limits: SearchLimits = SEARCH_LIMITS,
): Promise<Found> {
  const { beganAt, physics } = own;
  const blocks = programBlocks(state);
  const order = blocks.map((block) => block.id ?? '');
  const places = new Map<string, Place>();
  let changes = 0;
  /** Why the search ends now, if it does. */
  const over = (): Found['ended'] | null =>
    tools.signal?.aborted
      ? 'stopped'
      : tools.now() - beganAt >= limits.timeMs
        ? 'time'
        : changes >= limits.changes
          ? 'changes'
          : null;
  const { result } = own.run;
  const spellOf = new Map(own.spells.map((spell) => [spell.blockId, spell]));
  const poseAt = (timeMs: number): TimedPose => ({
    ...momentAt(result.frames, result.events, timeMs).pose!,
    timeMs,
  });
  const miss = missOf(result, own.run.verdict.goals, own.run.trial);

  const seen = new Set([blocksKey(blocks)]);
  /** Runs one change; what it missed, or `null` when it was not tried or it passed. */
  const attempt = async (change: Change): Promise<Miss | null> => {
    // Known already, and a block that never ran has no moment to show.
    const at = change.at.filter(({ blockId }) => !places.has(blockId) && spellOf.has(blockId));
    const key = blocksKey(change.blocks);
    if (at.length === 0 || seen.has(key) || over()) return null;
    seen.add(key);
    changes += 1;
    const tried = await runWithin(
      withBlocks(state, change.blocks),
      { physics, steps: false },
      beganAt,
      tools,
      limits,
    );
    if (!tried) return null;
    if (!tried.passed) {
      return missOf(tried.run.result, tried.run.verdict.goals, tried.run.trial);
    }
    for (const { blockId, idea, when } of at) {
      const { startMs, endMs } = spellOf.get(blockId)!;
      const place: Place = {
        blockId,
        idea,
        moment: { timeMs: when === 'before' ? startMs : endMs, when },
      };
      places.set(blockId, place);
      tools.onPlace?.(place);
    }
    return null;
  };
  /** One block in place of another. */
  const instead = (index: number, block: BlockState, idea: Idea): Change => ({
    blocks: blocks.map((each, i) => (i === index ? block : each)),
    at: [
      {
        blockId: order[index]!,
        idea,
        when: idea === 'distance' || idea === 'choice' ? 'after' : 'before',
      },
    ],
  });
  const numbers = blocks.flatMap((block, index) => {
    const number = numberIn(block);
    return number ? [{ index, block, ...number }] : [];
  });
  const way = (block: BlockState) => (block.fields?.DIRECTION === 'BACKWARD' ? -1 : 1);

  // 1. A number, worked out from where the robot was; once more when that came nearer.
  for (const { index, block, kind, value } of numbers) {
    const spell = spellOf.get(order[index]!);
    if (!spell || !miss.focus) continue;
    const from = poseAt(spell.startMs);
    const next = solved(kind, value, way(block), from, miss.focus);
    if (next === null || next === value) continue;
    const after = await attempt(
      instead(index, withNumber(block, next), numberIdea(kind, value, next)),
    );
    if (!after?.focus || after.score >= miss.score) continue;
    const focus = { ...after.focus, timeMs: miss.focus.timeMs };
    const again = solved(kind, next, way(block), from, focus);
    if (again === null || again === next) continue;
    await attempt(instead(index, withNumber(block, again), numberIdea(kind, value, again)));
  }
  // 2. The other way round.
  for (const { index, block, kind, value } of numbers) {
    if (kind === 'angle' && value !== 0) {
      await attempt(instead(index, withNumber(block, -value), 'turn'));
    }
  }
  for (const [index, block] of blocks.entries()) {
    const direction = block.fields?.DIRECTION;
    if (direction !== 'FORWARD' && direction !== 'BACKWARD') continue;
    const other = direction === 'FORWARD' ? 'BACKWARD' : 'FORWARD';
    await attempt(instead(index, withChoice(block, 'DIRECTION', other), 'direction'));
  }
  // 3. Another choice on a menu: here the only one is a move's unit, and the level's is mm.
  for (const [index, block] of blocks.entries()) {
    if (block.fields?.UNIT === undefined || block.fields.UNIT === 'MM') continue;
    await attempt(instead(index, withChoice(block, 'UNIT', 'MM'), 'choice'));
  }
  // 4. Two neighbours the other way round, then a block left out. (The last block of a loop taken
  // out of it comes with the first level that gives one: unit 1 has no loops.)
  for (let index = 0; index + 1 < blocks.length; index += 1) {
    const swapped = [...blocks];
    swapped[index] = blocks[index + 1]!;
    swapped[index + 1] = blocks[index]!;
    await attempt({
      blocks: swapped,
      at: [index, index + 1].map((i) => ({
        blockId: order[i]!,
        idea: 'order' as const,
        when: 'before' as const,
      })),
    });
  }
  for (let index = 0; index < blocks.length; index += 1) {
    await attempt({
      blocks: blocks.filter((_, i) => i !== index),
      at: [{ blockId: order[index]!, idea: 'extra', when: 'before' }],
    });
  }
  // 5. A few other numbers.
  for (const { index, block, kind, value } of numbers) {
    for (const next of otherNumbers(kind, value)) {
      if (next === value) continue;
      await attempt(instead(index, withNumber(block, next), numberIdea(kind, value, next)));
    }
  }
  // 6. Only when no change to a block that is there passed: one of the level's own put in.
  if (places.size === 0) {
    for (let gap = 0; gap <= blocks.length; gap += 1) {
      const before = blocks[gap - 1] && spellOf.get(order[gap - 1]!);
      const after = blocks[gap] && spellOf.get(order[gap]!);
      const timeMs = after?.startMs ?? before?.endMs;
      if (timeMs === undefined) continue;
      const at: Change['at'] = [
        ...(before ? [{ blockId: before.blockId, idea: 'missing', when: 'after' } as const] : []),
        ...(after ? [{ blockId: after.blockId, idea: 'missing', when: 'before' } as const] : []),
      ];
      for (const item of level.blocks) {
        if (item.kind !== 'block') continue;
        const { kind: _kind, ...offered } = item as typeof item & BlockState;
        void _kind;
        for (const block of putIn(offered, poseAt(timeMs), miss)) {
          await attempt({ blocks: [...blocks.slice(0, gap), block, ...blocks.slice(gap)], at });
        }
      }
    }
  }
  return {
    places: [...places.values()].sort(
      (a, b) => order.indexOf(a.blockId) - order.indexOf(b.blockId),
    ),
    changes,
    ended: over() ?? 'all',
  };
}

/** A block of the level's as it might stand in a gap: with the number worked out, then plain. */
function putIn(offered: BlockState, from: TimedPose, miss: Miss): BlockState[] {
  const number = numberIn(offered);
  if (!number) return [offered];
  // A block at the very end can still bring the robot to its place.
  const focus = miss.focus && { ...miss.focus, timeMs: miss.focus.timeMs + 1 };
  const way = offered.fields?.DIRECTION === 'BACKWARD' ? -1 : 1;
  const worked = focus && solved(number.kind, 0, way, from, focus);
  const values = [
    ...(worked !== null && Math.abs(worked) >= 5 ? [worked] : []),
    ...(number.kind === 'angle' ? [90, -90] : [number.value]),
  ];
  return values.map((value) => withNumber(offered, value));
}
