/**
 * How sure, on the Path tab (ADR 0021, step 14e): pretend runs that RUN the path's moves, each as
 * a slightly different robot, so the moves that find the robot's place again (To a line, Follow
 * line, Line up, Wall) react to where that pretend robot really is. The spread grows along drives
 * and turns and shrinks at each reset, and a reset whose pretend runs scatter is not one
 * (the mockup's finding 3).
 *
 * The robot's errors follow ADR 0016's model (../sim/spread.ts, where it is described): from its
 * drift per metre, each pretend run drives (1 + a) times as far and creeps sideways; from its drift
 * per 90°, it turns (1 + b) times as far. A reset is not perfect either, and its own error is a
 * CHOICE until it is measured on the real mat (ADR 0021, section 4): 9 in 10 lines found within
 * 2 mm along the way, and walls and line-ups within 1° and 0.5°.
 *
 * The moves are the plan's (./path.ts): a point's turn and drive keep the numbers the plan gave
 * them, as the blocks do.
 */
import { phrase, type Phrase } from '../i18n/phrase';
import type { RobotProfile } from '../robots/profile';
import {
  findLine,
  followBetween,
  followLine,
  lineUp,
  pushToWall,
  type PathPlan,
  type PathRoom,
  type PathSensing,
  type PathStep,
} from './path';
import { normalHeading } from './pose';

interface Pose {
  readonly xMm: number;
  readonly yMm: number;
  readonly headingDeg: number;
}

/** How many pretend runs (fewer than a run's 100: each one runs the moves again). */
export const PATH_SPREAD_RUNS = 40;
/** "9 in 10". */
const SHARE = 0.9;
/** The resets' own errors, one standard deviation (a choice, see above). */
const LINE_STOP_MM = 1.2;
const WALL_DEG = 0.6;
const LINE_UP_DEG = 0.3;

export interface MoveSpread {
  /** Where each pretend run is after this move. */
  readonly ends: readonly Pose[];
  /** 9 in 10 are within this distance of the plan's place, mm. */
  readonly radiusMm: number;
  /** 9 in 10 face within ± this of the plan's heading, degrees. */
  readonly headingDeg: number;
  /** 9 in 10 are within this far of the plan's place along the way it faces, mm. */
  readonly alongMm: number;
}

export interface PathSpread {
  readonly runs: number;
  /** One for each move in the list. */
  readonly moves: readonly MoveSpread[];
  /** At the end, with the path's resets and with the same moves driven by distance and angle only. */
  readonly end: { readonly withResets: number; readonly withoutResets: number };
  readonly resets: number;
  /** The moves whose reset does not reset, by index, with why. */
  readonly unreliable: ReadonlyMap<number, Phrase>;
  readonly drift: { readonly perMetreMm: number | null; readonly per90Deg: number | null };
}

/** A small seeded random number generator (mulberry32), so the same path shows the same spread. */
function random(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function normal(next: () => number) {
  const u = Math.max(next(), 1e-12);
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * next());
}

const RAD = Math.PI / 180;

interface Errors {
  /** Drives (1 + scale) times as far. */
  readonly scale: number;
  /** Creeps this many degrees per mm driven. */
  readonly creep: number;
  /** Turns (1 + turn) times as far. */
  readonly turn: number;
  /** Draws a reset's own error. */
  readonly draw: () => number;
}

/** One step of the plan, run from `pose` by a pretend robot. */
function runStep(
  pose: Pose,
  step: PathStep,
  err: Errors,
  sensing: PathSensing | null,
  room: PathRoom | null,
): Pose {
  switch (step.kind) {
    case 'straight': {
      let p = pose;
      const total = step.mm * (1 + err.scale);
      const n = Math.max(1, Math.ceil(Math.abs(total) / 10));
      for (let i = 0; i < n; i += 1) {
        const ds = total / n;
        const heading = p.headingDeg + err.creep * Math.abs(ds);
        const mid = ((p.headingDeg + heading) / 2) * RAD;
        p = {
          xMm: p.xMm + ds * Math.cos(mid),
          yMm: p.yMm + ds * Math.sin(mid),
          headingDeg: heading,
        };
      }
      return p;
    }
    case 'turn':
      // Pybricks turns clockwise for a positive angle; the MAT frame counts the other way.
      return { ...pose, headingDeg: pose.headingDeg - step.degrees * (1 + err.turn) };
    case 'untilLine': {
      const found = findLine(pose, { ...step, kind: 'toLine' }, sensing);
      const mm = (found.mm + err.draw() * LINE_STOP_MM) * (step.backward ? -1 : 1);
      return {
        ...pose,
        xMm: pose.xMm + mm * Math.cos(pose.headingDeg * RAD),
        yMm: pose.yMm + mm * Math.sin(pose.headingDeg * RAD),
      };
    }
    case 'follow':
    case 'followUntil': {
      const item =
        step.kind === 'follow'
          ? // The follower counts its distance with the wheels, so it goes (1 + scale) times as far.
            {
              kind: 'follow' as const,
              port: step.port,
              edge: step.edge,
              until: 'mm' as const,
              mm: step.mm * (1 + err.scale),
              stopPort: step.port,
            }
          : {
              kind: 'follow' as const,
              port: step.port,
              edge: step.edge,
              until: 'cross' as const,
              mm: 0,
              stopPort: step.stopPort,
            };
      return followLine(pose, item, sensing).poses.at(-1) ?? pose;
    }
    case 'followBetween':
    case 'followBetweenUntil': {
      const item =
        step.kind === 'followBetween'
          ? {
              kind: 'followBetween' as const,
              leftPort: step.leftPort,
              rightPort: step.rightPort,
              until: 'mm' as const,
              mm: step.mm * (1 + err.scale),
            }
          : {
              kind: 'followBetween' as const,
              leftPort: step.leftPort,
              rightPort: step.rightPort,
              until: 'cross' as const,
              mm: 0,
            };
      return followBetween(pose, item, sensing).poses.at(-1) ?? pose;
    }
    case 'lineUp': {
      const end = lineUp(pose, { ...step, kind: 'lineUp' }, sensing).poses.at(-1) ?? pose;
      return { ...end, headingDeg: end.headingDeg + err.draw() * LINE_UP_DEG };
    }
    case 'wall': {
      if (!room) return pose;
      const pushed = pushToWall(pose, step.forward, step.seconds, room);
      if (!pushed) return pose;
      return 'short' in pushed
        ? pushed.pose
        : { ...pushed.pose, headingDeg: pushed.pose.headingDeg + err.draw() * WALL_DEG };
    }
    default:
      return pose;
  }
}

const share = (values: readonly number[]) => {
  const sorted = [...values].sort((p, q) => p - q);
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * SHARE))] ?? 0;
};

/** The resets that the plan's moves make, by the kinds of step that find the robot's place. */
const RESET_STEPS = new Set<PathStep['kind']>([
  'untilLine',
  'follow',
  'followUntil',
  'followBetween',
  'followBetweenUntil',
  'lineUp',
  'wall',
]);

/**
 * The path's spread: `runs` pretend runs of the plan's moves from `start`, and the same with each
 * reset replaced by the drive and turn that would take the robot from its start to its end (what
 * the robot would do without it). `null` when the robot's drift is not known (the Robots page).
 */
export function pathSpread(
  start: Pose,
  plan: PathPlan,
  robot: RobotProfile,
  sensing: PathSensing | null,
  room: PathRoom | null,
  options: { readonly runs?: number; readonly seed?: number } = {},
): PathSpread | null {
  const { perMetreMm, per90Deg } = robot.drift;
  if (perMetreMm === null && per90Deg === null) return null;
  const runs = options.runs ?? PATH_SPREAD_RUNS;
  const next = random(options.seed ?? 1);
  const d = (perMetreMm ?? 0) / 1000;
  const creep = (2 * (perMetreMm ?? 0)) / 1000 ** 2 / RAD;
  const e = (per90Deg ?? 0) / 90;
  // Without its resets: each reset move's steps become the straight drive and turn between the
  // plan's poses before and after it.
  const before = (index: number) => (index > 0 ? plan.items[index - 1]!.pose : start);
  const plain = plan.items.map((item, index): readonly PathStep[] => {
    if (!item.steps.some((step) => RESET_STEPS.has(step.kind))) return item.steps;
    const from = before(index);
    const to = item.pose;
    const along =
      (to.xMm - from.xMm) * Math.cos(from.headingDeg * RAD) +
      (to.yMm - from.yMm) * Math.sin(from.headingDeg * RAD);
    const turn = Math.round(normalHeading(to.headingDeg - from.headingDeg));
    return [
      ...(Math.abs(along) >= 1 ? [{ kind: 'straight' as const, mm: Math.round(along) }] : []),
      ...(turn !== 0 ? [{ kind: 'turn' as const, degrees: -turn }] : []),
    ];
  });
  const ends: Pose[][] = plan.items.map(() => []);
  const plainEnds: Pose[] = [];
  for (let run = 0; run < runs; run += 1) {
    const err: Errors = {
      scale: normal(next) * d,
      creep: normal(next) * creep,
      turn: normal(next) * e,
      draw: () => normal(next),
    };
    let pose = start;
    let plainPose = start;
    plan.items.forEach((item, index) => {
      for (const step of item.steps) pose = runStep(pose, step, err, sensing, room);
      for (const step of plain[index]!) plainPose = runStep(plainPose, step, err, sensing, room);
      ends[index]!.push(pose);
    });
    plainEnds.push(plainPose);
  }
  const moves = plan.items.map((item, index): MoveSpread => {
    const at = item.pose;
    const a = at.headingDeg * RAD;
    const list = ends[index]!;
    return {
      ends: list,
      radiusMm: share(list.map((p) => Math.hypot(p.xMm - at.xMm, p.yMm - at.yMm))),
      headingDeg: share(list.map((p) => Math.abs(normalHeading(p.headingDeg - at.headingDeg)))),
      alongMm: share(
        list.map((p) => Math.abs((p.xMm - at.xMm) * Math.cos(a) + (p.yMm - at.yMm) * Math.sin(a))),
      ),
    };
  });
  // A reset that does not reset: what it fixes (its heading, or for To a line its place along the
  // way) ends further apart than before it.
  const unreliable = new Map<number, Phrase>();
  plan.items.forEach((item, index) => {
    if (!item.resets) return;
    const now = moves[index]!;
    const prev = index > 0 ? moves[index - 1]! : null;
    const toLine = item.steps.some((step) => step.kind === 'untilLine');
    const wider = toLine
      ? now.alongMm > Math.max((prev?.radiusMm ?? 0) * 1.5, (prev?.radiusMm ?? 0) + 20)
      : now.headingDeg > Math.max(3, (prev?.headingDeg ?? 0) * 1.5);
    if (wider) {
      unreliable.set(
        index,
        phrase('path.unreliable', {
          mm: Math.round(now.radiusMm),
          deg: Math.round(now.headingDeg),
        }),
      );
    }
  });
  const last = plan.items.at(-1)?.pose ?? start;
  return {
    runs,
    moves,
    end: {
      withResets: moves.at(-1)?.radiusMm ?? 0,
      withoutResets: share(plainEnds.map((p) => Math.hypot(p.xMm - last.xMm, p.yMm - last.yMm))),
    },
    resets: plan.items.filter((item) => item.resets).length,
    unreliable,
    drift: { perMetreMm, per90Deg },
  };
}
