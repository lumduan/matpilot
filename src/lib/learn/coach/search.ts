/**
 * Finding the place to look at (ADR 0039, "How it finds the place"): small changes to the child's
 * own program, one at a time, each run on the level's mat, to see where one of them would pass the
 * level's goals.
 *
 * **What leaves this file is a `Place`: a block, a kind of idea and a moment of the child's own
 * run.** The change that passed, with its number, stays in here: the helper cannot say what it was
 * never given. And it never reads the level's solution or its hints (places.test.ts makes them
 * throw), so it follows whatever way the child chose.
 *
 * The order of the changes is the one the ADR measured. Where the program can be worked out on
 * paper (./reckon.ts), every number is looked for there first, and a change that would end far from
 * the goal is left aside: only what may pass takes one of the forty tries.
 */
import type { Pose } from '../../sim/engine';
import type { SimResult } from '../../sim/runner';
import { momentAt } from '../../sim/stepping';
import type { GoalResult, Outline, TrialRun } from '../check';
import type { Level, Trial } from '../level';
import { DEFINE_BLOCK, type BlockState, type WorkspaceState } from '../program';
import {
  copyOf,
  fits,
  isLoop,
  isLoose,
  isOpen,
  menusIn,
  mouthNames,
  numbersIn,
  rowsOf,
  treeKey,
  treeOf,
  withAt,
  withTree,
  type BlockNumber,
  type NumberKind,
  type Row,
  type Tree,
} from './blocks';
import { ON_PAPER, nextNumbers, numberIdea, otherChoices, otherNumbers, otherWay } from './changes';
import { distanceTo, middleOf, zoneToReach } from './look';
import { NEARLY_MM, aimOf, foretells, reckon } from './reckon';
import { partAt, spellToShow, spellsOf } from './spells';

/**
 * The kinds of idea a place can be about: which way it turns, how much it turns, forward or
 * backward, how far, the order, a choice on a menu, a block too many, a block missing; and with
 * loops, sensors and variables: how many times, inside a loop or after it, what a sensor looks for,
 * where to stop or decide, the two ways of an "if", a number that is kept or handed on, how long,
 * how fast, and a place on the mat.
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
  'times',
  'inside',
  'sees',
  'limit',
  'ways',
  'value',
  'time',
  'speed',
  'place',
] as const;
export type Idea = (typeof IDEAS)[number];

/**
 * A moment of the child's own run: as a block is about to start, or has just finished; or the end
 * of a run that stopped while the block was still going.
 */
export interface Moment {
  readonly timeMs: number;
  readonly when: 'before' | 'after' | 'during';
}

/** A place worth looking at. All that the search hands over. */
export interface Place {
  readonly blockId: string;
  readonly idea: Idea;
  readonly moment: Moment;
}

/** One time a block of the child's own run was done. */
export interface Spell {
  readonly blockId: string;
  readonly startMs: number;
  readonly endMs: number;
  /** The run ended before the block did. */
  readonly cut?: true;
  /** For a loop: when each of its rounds ended. */
  readonly rounds?: readonly number[];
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
  /** The first version of the mat that it did not pass; one that passes: the first that was run. */
  readonly run: TrialRun;
  /** With `steps`: when each block started, ms, in order, and the part of the program it was in. */
  readonly starts: readonly {
    readonly blockId: string;
    readonly timeMs: number;
    readonly part?: string | null;
  }[];
  /** The robot's outline, for what is worked out on paper. */
  readonly outline?: Outline;
}

export interface TryOptions {
  /** With the physics engine, as the page's own run. */
  readonly physics: boolean;
  /** Note when each block starts (ADR 0028). */
  readonly steps: boolean;
  /** Stop the run after this much real time. */
  readonly limitMs: number;
  /** The version of the mat to run first: the one the child's run did not pass. */
  readonly first?: Trial;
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
  /** Each time a block ran, in the order they started. */
  readonly spells: readonly Spell[];
  /** The robot's outline, when it is known. */
  readonly outline?: Outline;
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
const MOST_MM = 3000;

/** The kinds of number that `solved` can work out from where the robot was. */
type Worked = Extract<NumberKind, 'mm' | 'angle'>;

/**
 * The number that would bring the run's point to its place, were everything else the same: a move
 * longer or shorter along the ways the robot faced, or a turn about where it stood. `null` when no
 * number would.
 */
function solved(
  kind: Worked,
  value: number,
  /** 1 forward, -1 backward. */
  way: number,
  /** Where the robot was, each time the block started. */
  from: readonly TimedPose[],
  focus: NonNullable<Miss['focus']>,
): number | null {
  const before = from.filter((pose) => pose.timeMs < focus.timeMs);
  const [first] = before;
  if (!first) return null;
  if (kind === 'mm') {
    let [x, y] = [0, 0];
    for (const { headingDeg } of before) {
      x += Math.cos((headingDeg * Math.PI) / 180);
      y += Math.sin((headingDeg * Math.PI) / 180);
    }
    const size = x * x + y * y;
    // Round and round: the moves take each other back, whatever their length.
    if (size < 0.2) return null;
    const along = (((focus.to.xMm - focus.xMm) * x + (focus.to.yMm - focus.yMm) * y) * way) / size;
    const next = Math.round((value + along) / 5) * 5;
    return next > 0 && next <= MOST_MM ? next : null;
  }
  // Turned more than once: a sum that is no longer about one place.
  if (before.length > 1) return null;
  if (Math.hypot(focus.xMm - first.xMm, focus.yMm - first.yMm) < 30) return null;
  const now = Math.atan2(focus.yMm - first.yMm, focus.xMm - first.xMm);
  const then = Math.atan2(focus.to.yMm - first.yMm, focus.to.xMm - first.xMm);
  // The block turns clockwise for a positive number, the mat's angles go the other way.
  return Math.round(normal(value - normal(((then - now) * 180) / Math.PI)));
}

/** How much further than it did a robot that drove from `a` to `b` has to go, mm: to its place. */
function furtherOn(a: Pose, b: Pose, { xMm, yMm, to }: NonNullable<Miss['focus']>): number {
  const [x, y] = [b.xMm - a.xMm, b.yMm - a.yMm];
  const drove = Math.hypot(x, y);
  return drove < 30 ? 0 : Math.round(((to.xMm - xMm) * x + (to.yMm - yMm) * y) / drove / 5) * 5;
}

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

/** One change to the program: the stacks after it, and the blocks it is about. */
interface Change {
  readonly tree: Tree;
  readonly at: readonly (Omit<Place, 'moment'> & { readonly when: 'before' | 'after' })[];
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
    const own = await runWithin(
      state,
      { physics, steps: true, first: child.trial },
      beganAt,
      tools,
      limits,
    );
    if (!own || !sameEnd(own.run, child)) continue;
    const { starts, run, outline } = own;
    const { timeMs, end } = run.result;
    return {
      run,
      spells: spellsOf(treeOf(state), starts, timeMs, end.reason === 'finished'),
      ...(outline ? { outline } : {}),
      physics,
      beganAt,
    };
  }
  return null;
}

/** The ideas looked at once the block is done: how far it brought the robot, and where it stopped. */
const AFTER: ReadonlySet<Idea> = new Set([
  'distance',
  'choice',
  'times',
  'limit',
  'sees',
  'time',
  'speed',
  'place',
]);
/** The moment to look at an "if" is as it asks: what is inside it may take long. */
const ASKS = 'controls_if';
const AT_ONCE_MS = 50;

const whenOf = (block: BlockState, idea: Idea): 'before' | 'after' =>
  AFTER.has(idea) && block.type !== ASKS ? 'after' : 'before';

/** Of the numbers on paper, every so many are looked at first, then the ones beside those near. */
const SKIP: Partial<Record<NumberKind, number>> = { mm: 5, angle: 5, place: 5 };
const WORTH_MM = 150;

/** The middles of the runs of numbers that would do, the nearest to the child's number first. */
function middles(numbers: readonly number[], good: readonly boolean[], value: number): number[] {
  const out: number[] = [];
  for (let from = 0; from < numbers.length; from += 1) {
    if (!good[from]) continue;
    let to = from;
    while (good[to + 1]) to += 1;
    out.push(numbers[Math.floor((from + to) / 2)]!);
    from = to;
  }
  return out.sort((a, b) => Math.abs(a - value) - Math.abs(b - value));
}

/**
 * Tries small changes to a program that did not pass (`own`, from `readOwnRun`), until every one
 * is tried or a limit is reached.
 */
export async function findPlaces(
  level: Pick<Level, 'blocks' | 'start'>,
  state: WorkspaceState,
  own: OwnRun,
  tools: SearchTools,
  limits: SearchLimits = SEARCH_LIMITS,
): Promise<Found> {
  const { beganAt, physics, spells, outline } = own;
  const { result, trial } = own.run;
  const tree = treeOf(state);
  const rows = rowsOf(tree);
  const order = rows.map(({ node }) => node.block.id ?? '');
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
  const ran = new Set(spells.map((spell) => spell.blockId));
  const poseAt = (timeMs: number): TimedPose => ({
    ...momentAt(result.frames, result.events, timeMs).pose!,
    timeMs,
  });
  const startsOf = (blockId: string) =>
    spells.filter((spell) => spell.blockId === blockId).map((spell) => poseAt(spell.startMs));
  const miss = missOf(result, own.run.verdict.goals, trial);

  // On paper, while that foretells the child's own run: where a changed program would end.
  const start: Pose = trial.start ?? level.start;
  const aim = (changed: Tree) => {
    const way = reckon(changed, start);
    return way && outline ? aimOf(way, trial, outline) : null;
  };
  const ownWay = outline && result.end.reason === 'finished' ? reckon(tree, start) : null;
  const ownAim = ownWay && aim(tree);
  const paper =
    ownWay !== null &&
    result.frames.length > 0 &&
    foretells(ownWay, result.frames.at(-1)!.pose) &&
    (ownAim!.far > 0 || ownAim!.over);
  /** Far from passing on paper: not worth one of the tries. */
  const hopeless = (changed: Tree) => {
    if (!paper) return false;
    const found = aim(changed);
    return found !== null && (found.far > NEARLY_MM || found.over);
  };

  const seen = new Set([treeKey(tree)]);
  /** Runs one change; what it missed, or `null` when it was not tried or it passed. */
  const attempt = async (change: Change): Promise<Miss | null> => {
    // Known already, and a block that never ran has no moment to show.
    const at = change.at.filter(({ blockId }) => !places.has(blockId) && ran.has(blockId));
    if (at.length === 0 || over() || !fits(change.tree)) return null;
    const key = treeKey(change.tree);
    if (seen.has(key)) return null;
    seen.add(key);
    if (hopeless(change.tree)) return null;
    changes += 1;
    const tried = await runWithin(
      withTree(state, change.tree),
      { physics, steps: false, first: trial },
      beganAt,
      tools,
      limits,
    );
    if (!tried) return null;
    if (!tried.passed) {
      return missOf(tried.run.result, tried.run.verdict.goals, tried.run.trial);
    }
    const differMs = partAt(result.frames, tried.run.result.frames);
    for (const { blockId, idea, when } of at) {
      const spell = spellToShow(spells, blockId, differMs)!;
      // A block that is done at once, such as one that sets the speed, brought the robot nowhere.
      const atOnce = idea !== 'missing' && !spell.cut && spell.endMs - spell.startMs < AT_ONCE_MS;
      const place: Place = {
        blockId,
        idea,
        moment:
          when === 'before' || atOnce
            ? { timeMs: spell.startMs, when: 'before' }
            : { timeMs: spell.endMs, when: spell.cut ? 'during' : 'after' },
      };
      places.set(blockId, place);
      tools.onPlace?.(place);
    }
    return null;
  };
  /** The program with something done to its block `index`. */
  const changed = (index: number, change: (row: Row, all: readonly Row[]) => void): Tree => {
    const copy = copyOf(tree);
    const all = rowsOf(copy);
    change(all[index]!, all);
    return copy;
  };
  /** One block in place of another. */
  const instead = (index: number, block: BlockState, idea: Idea): Change => ({
    tree: changed(index, ({ node }) => {
      node.block = block;
    }),
    at: [{ blockId: order[index]!, idea, when: whenOf(block, idea) }],
  });
  const numbers = rows.flatMap(({ node: { block } }, index) =>
    isOpen(block) ? numbersIn(block).map((number) => ({ index, block, number })) : [],
  );
  const to = (index: number, block: BlockState, number: BlockNumber, value: number) =>
    instead(index, withAt(block, number.path, value), numberIdea(number, value));
  const way = (block: BlockState) => (block.fields?.DIRECTION === 'BACKWARD' ? -1 : 1);
  let rested = tools.now();
  /** The page's own work goes on between two looks at the paper: a key, a picture of the robot. */
  const breathe = async () => {
    if (tools.now() - rested < 12) return;
    await new Promise((go) => setTimeout(go, 0));
    rested = tools.now();
  };
  /** The numbers that would do on paper, for a number that `put` puts in the program. */
  const onPaper = async (
    kind: NumberKind,
    value: number,
    put: (value: number) => Tree,
  ): Promise<number[]> => {
    const all = ON_PAPER[kind];
    const skip = SKIP[kind] ?? 1;
    /** How far from passing each number is, once looked at; -1 for one that passes. */
    const far = new Map<number, number>();
    const look = async (index: number) => {
      if (far.has(index) || index < 0 || index >= all.length || over()) return;
      const found = aim(put(all[index]!));
      far.set(index, !found ? Infinity : found.far === 0 && !found.over ? -1 : found.far);
      await breathe();
    };
    for (let index = 0; index < all.length; index += skip) await look(index);
    // Between two that came near, every one.
    if (skip > 1) {
      for (const [index, off] of [...far]) {
        if (off > WORTH_MM) continue;
        for (let next = index - skip + 1; next < index + skip; next += 1) await look(next);
      }
    }
    return middles(
      all,
      all.map((_, index) => far.get(index) === -1),
      value,
    );
  };

  // 1. A number, worked out: on paper, or from where the robot was (once more when that came
  // nearer); a number that is counted, one more and one less.
  for (const { index, block, number } of numbers) {
    const { kind, value } = number;
    if (!ran.has(order[index]!)) continue;
    if (paper) {
      const good = await onPaper(kind, value, (each) => to(index, block, number, each).tree);
      for (const next of good.slice(0, 2)) await attempt(to(index, block, number, next));
      continue;
    }
    const nearby = nextNumbers(number);
    if (nearby.length > 0) {
      for (const next of nearby) await attempt(to(index, block, number, next));
      continue;
    }
    if (!miss.focus) continue;
    if (kind === 'limit') {
      const spell = spells.filter((each) => each.blockId === order[index]).at(-1)!;
      const [a, b] = [poseAt(spell.startMs), poseAt(spell.endMs)];
      // A sensor may count up or down on the way, so both ways, once more when that came nearer.
      for (const sign of [1, -1]) {
        const further = value + sign * furtherOn(a, b, miss.focus);
        if (further === value || further <= 0) continue;
        const after = await attempt(to(index, block, number, further));
        if (!after?.focus || after.score >= miss.score) continue;
        const again = further + sign * furtherOn(a, b, after.focus);
        if (again > 0 && again !== further) await attempt(to(index, block, number, again));
      }
      continue;
    }
    if (kind !== 'mm' && kind !== 'angle') continue;
    const from = startsOf(order[index]!);
    const next = solved(kind, value, way(block), from, miss.focus);
    if (next === null || next === value) continue;
    const after = await attempt(to(index, block, number, next));
    if (!after?.focus || after.score >= miss.score) continue;
    const focus = { ...after.focus, timeMs: miss.focus.timeMs };
    const again = solved(kind, next, way(block), from, focus);
    if (again === null || again === next) continue;
    await attempt(to(index, block, number, again));
  }
  // 2. The other way round.
  for (const { index, block, number } of numbers) {
    if ((number.kind === 'angle' || number.kind === 'value') && number.value !== 0) {
      await attempt(to(index, block, number, -number.value));
    }
  }
  const open = rows.flatMap(({ node: { block } }, index) =>
    isOpen(block) ? [{ index, block }] : [],
  );
  for (const { index, block } of open) {
    for (const each of otherWay(block)) await attempt(instead(index, each.block, each.idea));
  }
  // 3. Another choice on a menu, and the two ways of an "if" the other way round.
  const offered = level.blocks.flatMap((item) =>
    item.kind === 'block' ? menusIn(item as unknown as BlockState) : [],
  );
  for (const { index, block } of open) {
    for (const each of otherChoices(block, offered, trial)) {
      await attempt(instead(index, each.block, each.idea));
    }
    if (block.type === 'controls_if' && mouthNames(block).length === 2) {
      await attempt({
        tree: changed(index, ({ node: { mouths } }) => {
          const [a, b] = mouths.map((mouth) => mouth.nodes.splice(0));
          mouths[0]!.nodes.push(...b!);
          mouths[1]!.nodes.push(...a!);
        }),
        at: [{ blockId: order[index]!, idea: 'ways', when: 'before' }],
      });
    }
  }
  // 4. Two neighbours the other way round, a block left out, and one on the other side of a loop's
  // end or its beginning.
  const free = (row: Row | undefined): row is Row =>
    row !== undefined && row.parent !== null && isLoose(row.node.block);
  const rowIn = (list: Row['list'], index: number) =>
    rows.findIndex((row) => row.list === list && row.index === index);
  for (const [index, row] of rows.entries()) {
    const next = rowIn(row.list, row.index + 1);
    if (next < 0 || !free(row) || !free(rows[next])) continue;
    await attempt({
      tree: changed(index, ({ list, index: i }) => list.splice(i, 2, list[i + 1]!, list[i]!)),
      at: [index, next].map((i) => ({
        blockId: order[i]!,
        idea: 'order' as const,
        when: 'before' as const,
      })),
    });
  }
  for (const [index, row] of rows.entries()) {
    if (!free(row)) continue;
    await attempt({
      tree: changed(index, ({ list, index: i }) => list.splice(i, 1)),
      at: [{ blockId: order[index]!, idea: 'extra', when: 'before' }],
    });
  }
  for (const [index, row] of rows.entries()) {
    if (!isLoop(row.node.block.type) || !free(row)) continue;
    const inside = row.node.mouths[0]!.nodes;
    const moves: [number, (row: Row) => void][] = [
      // The last block inside comes out; the one after goes in.
      [
        rowIn(inside, inside.length - 1),
        ({ node, list, index: i }) => list.splice(i + 1, 0, node.mouths[0]!.nodes.pop()!),
      ],
      [
        rowIn(row.list, row.index + 1),
        ({ node, list, index: i }) => node.mouths[0]!.nodes.push(...list.splice(i + 1, 1)),
      ],
      [
        rowIn(inside, 0),
        ({ node, list, index: i }) => list.splice(i, 0, node.mouths[0]!.nodes.shift()!),
      ],
      [
        rowIn(row.list, row.index - 1),
        ({ node, list, index: i }) => node.mouths[0]!.nodes.unshift(...list.splice(i - 1, 1)),
      ],
    ];
    for (const [moved, change] of moves) {
      if (!free(rows[moved])) continue;
      await attempt({
        tree: changed(index, change),
        at: [{ blockId: order[moved]!, idea: 'inside', when: 'before' }],
      });
    }
  }
  // 5. A few other numbers.
  for (const { index, block, number } of numbers) {
    for (const next of otherNumbers(number.kind, number.value)) {
      if (next !== number.value) await attempt(to(index, block, number, next));
    }
  }
  // 6. Only when no change to a block that is there passed: one of the level's own put in.
  if (places.size === 0) {
    for (const gap of gapsOf(rows, tree)) {
      const before = gap.before >= 0 ? order[gap.before]! : null;
      const after = gap.after >= 0 ? order[gap.after]! : null;
      const at: Change['at'] = [
        ...(before !== null
          ? [{ blockId: before, idea: 'missing', when: gap.within ? 'before' : 'after' } as const]
          : []),
        ...(after !== null ? [{ blockId: after, idea: 'missing', when: 'before' } as const] : []),
      ];
      const spell =
        spells.find((each) => each.blockId === after) ??
        spells.find((each) => each.blockId === before);
      if (!spell) continue;
      const pose = poseAt(spell.blockId === after || gap.within ? spell.startMs : spell.endMs);
      for (const item of level.blocks) {
        if (item.kind !== 'block') continue;
        const { kind: _kind, ...block } = item as typeof item & BlockState;
        void _kind;
        // A value goes inside a block, and a loop with nothing in it does nothing.
        if (!DOES_SOMETHING.has(block.type)) continue;
        // Nor does a function that calls itself ever end.
        if (block.type === 'mp_func_call' && block.fields?.FUNC === gap.defines) continue;
        const put = (each: BlockState): Tree => {
          const copy = copyOf(tree);
          gap.listIn(copy).splice(gap.index, 0, { block: each, mouths: [] });
          return copy;
        };
        const [number] = numbersIn(block);
        const values = !number
          ? [block]
          : paper
            ? (await onPaper(number.kind, 0, (value) => put(withAt(block, number.path, value))))
                .slice(0, 1)
                .map((value) => withAt(block, number.path, value))
            : putIn(block, number, pose, miss);
        for (const each of values) await attempt({ tree: put(each), at });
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

/** The level's blocks that do something by themselves, and so can be put in a gap. */
const DOES_SOMETHING: ReadonlySet<string> = new Set([
  'mp_move',
  'mp_move_turn',
  'mp_move_until',
  'mp_follow_line',
  'mp_follow_between_until',
  'mp_line_up',
  'mp_square_wall',
  'mp_move_start',
  'mp_move_stop',
  'mp_move_speed',
  'mp_wait_seconds',
  'mp_func_call',
  'mp_stop_program',
  'math_change',
  'variables_set',
  'mp_nav_drive_to',
  'mp_nav_line',
]);

/** A place between two blocks, or in an empty block, where one could be put. */
interface Gap {
  /** The blocks beside it, as places in the reading order; -1 for none. */
  readonly before: number;
  readonly after: number;
  /** `before` is the block it is inside, at its top. */
  readonly within: boolean;
  readonly index: number;
  /** The block of your own it is in, by id. */
  readonly defines: string | null;
  /** The same list of blocks in a copy of the program. */
  readonly listIn: (copy: Tree) => Row['list'];
}

function gapsOf(rows: readonly Row[], tree: Tree): Gap[] {
  const out: Gap[] = [];
  const stackOf = new Map(
    tree.flatMap((top) => rowsOf([top]).map((row) => [row.node, top.block] as const)),
  );
  const holders = [...tree.map((node) => node), ...rows.map((row) => row.node)];
  const all = [...new Set(holders)];
  const place = (node: Row['node'] | undefined) =>
    node === undefined ? -1 : rows.findIndex((row) => row.node === node);
  // Every list of blocks once, in reading order.
  const sorted = all.sort((a, b) => place(a) - place(b));
  for (const holder of sorted) {
    if (holder.block.movable === false && holder.block.deletable === false) continue;
    for (const [mouth, { nodes }] of holder.mouths.entries()) {
      const top = tree.indexOf(holder);
      const row = place(holder);
      const listIn = (copy: Tree) =>
        (top >= 0 ? copy[top]! : rowsOf(copy)[row]!.node).mouths[mouth]!.nodes;
      for (let index = 0; index <= nodes.length; index += 1) {
        const within = index === 0;
        out.push({
          before: within ? row : place(nodes[index - 1]),
          after: place(nodes[index]),
          within,
          index,
          defines:
            stackOf.get(holder)?.type === DEFINE_BLOCK ? (stackOf.get(holder)!.id ?? null) : null,
          listIn,
        });
      }
    }
  }
  return out;
}

/** A block of the level's as it might stand in a gap: with the number worked out, then plain. */
function putIn(
  offered: BlockState,
  number: BlockNumber,
  from: TimedPose,
  miss: Miss,
): BlockState[] {
  const { kind, path, value } = number;
  // A block at the very end can still bring the robot to its place.
  const focus = miss.focus && { ...miss.focus, timeMs: miss.focus.timeMs + 1 };
  const way = offered.fields?.DIRECTION === 'BACKWARD' ? -1 : 1;
  const worked =
    focus && (kind === 'mm' || kind === 'angle') ? solved(kind, 0, way, [from], focus) : null;
  const values = [
    ...(worked !== null && Math.abs(worked) >= 5 ? [worked] : []),
    ...(kind === 'angle' ? [90, -90] : [value]),
  ];
  return values.map((each) => withAt(offered, path, each));
}
