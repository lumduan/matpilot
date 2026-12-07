/**
 * Whether a run passes a Learn level (ADR 0022), from what the simulation reports: where the
 * robot ended and how it was turned, where every parcel ended, what it touched, and the program's
 * blocks. Each goal says, in a child's words, what happened, so a failed run says what to fix.
 */
import { contains, overlaps, rectCorners, type Polygon } from '../geometry/rect';
import type { SimResult } from '../sim/runner';
import type { TeamResult } from '../sim/team';
import { levelTrials, type Goal, type Level, type Trial } from './level';
import type { ProgramShape } from './program';
import type { Zone } from './scene';

/** The robot's outline in the ROBOT frame (../robots/shape.ts footprint), mm. */
export interface Outline {
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
}

export interface GoalResult {
  readonly goal: Goal;
  readonly ok: boolean;
  /** What happened, in words. */
  readonly message: string;
}

/** A competition table level's score (unit 13): the points of the goals done, of all of them. */
export interface Score {
  readonly points: number;
  readonly most: number;
  /** Points of goals done that wait for a job done (`Goal.afterAJob`): not in `points`. */
  readonly waiting: number;
}

export interface Verdict {
  readonly passed: boolean;
  readonly goals: readonly GoalResult[];
  /** Why the run did not finish, when it did not; `null` when it did. */
  readonly ended: string | null;
  /** The blocks that ran. */
  readonly blocks: number;
  /** 1 to 3 when passed, else 0. */
  readonly stars: number;
  /** Something to know, such as blocks that are not joined and so do not run. */
  readonly notes: readonly string[];
  /** How long the run took, ms: the slowest version of the mat's. */
  readonly timeMs: number;
  /**
   * The score, for a level whose goals carry points; `null` for the others. Over several versions
   * of the mat: the lowest, so a full score means every version scored in full.
   */
  readonly score: Score | null;
}

/** The score of these goals' results, or `null` when none of the goals carries points. */
export function scoreOf(goals: readonly GoalResult[]): Score | null {
  const scored = goals.filter((each) => each.goal.points !== undefined);
  if (scored.length === 0) return null;
  const most = scored.reduce((sum, each) => sum + each.goal.points!, 0);
  // Goals of 0 points each are no score sheet.
  if (most === 0) return null;
  const jobDone = scored.some(
    (each) => each.ok && each.goal.points! > 0 && !each.goal.bonus && !each.goal.afterAJob,
  );
  const counts = (each: GoalResult) => each.ok && (jobDone || !each.goal.afterAJob);
  return {
    points: scored.reduce((sum, each) => sum + (counts(each) ? each.goal.points! : 0), 0),
    most,
    waiting: scored.reduce(
      (sum, each) => sum + (each.ok && !counts(each) ? each.goal.points! : 0),
      0,
    ),
  };
}

/** The score in words: "Score: 60 of 100 points." */
export function scoreWords(score: Score, versions = 1): string {
  const lowest = versions > 1 ? `, the lowest of the ${versions} versions of the mat` : '';
  const full = score.points === score.most ? ' Full marks!' : '';
  const waiting =
    score.waiting > 0
      ? ` The ${score.waiting} points for parking count only when a job has scored too, as WRO’s rules say.`
      : '';
  return `Score: ${score.points} of ${score.most} points${lowest}.${full}${waiting}`;
}

/**
 * How long a passed run took, for a level with its own time limit (the missions' two minutes, as
 * at WRO): "The run took 41 s of the 120 s allowed." `null` for the other levels.
 */
export function timeWords(level: Level, verdict: Verdict): string | null {
  if (!level.seconds || !verdict.passed) return null;
  const seconds = Math.max(1, Math.round(verdict.timeMs / 1000));
  return `The run took ${seconds} s of the ${level.seconds} s allowed.`;
}

const zonePolygon = (zone: Zone): Polygon =>
  rectCorners({
    minX: zone.xMm,
    maxX: zone.xMm + zone.widthMm,
    minY: zone.yMm,
    maxY: zone.yMm + zone.heightMm,
  });

/** A parcel may move this far, mm, and still count as where it started (WRO's "not moved"). */
export const STILL_MM = 15;

/** How far a point is from a zone, mm (0 inside). */
function distanceToZone(zone: Zone, x: number, y: number): number {
  const dx = Math.max(zone.xMm - x, 0, x - (zone.xMm + zone.widthMm));
  const dy = Math.max(zone.yMm - y, 0, y - (zone.yMm + zone.heightMm));
  return Math.hypot(dx, dy);
}

/** A distance in words: whole millimetres, or centimetres from 100 mm. */
const howFar = (mm: number) =>
  mm < 100 ? `${Math.max(1, Math.round(mm))} mm` : `${Math.round(mm / 10)} cm`;

/** The difference between two headings, degrees, 0 to 180. */
const turnBetween = (a: number, b: number) => {
  const d = ((((a - b) % 360) + 540) % 360) - 180;
  return Math.abs(d);
};

/** How the run ended, in words, when it did not finish. */
function endWords(result: SimResult, seconds: number): string | null {
  const end = result.end;
  if (end.reason === 'finished') return null;
  if (end.reason === 'time') return `The run was stopped after ${seconds} seconds.`;
  if (end.reason === 'unsupported') return `The simulation cannot run ${end.what} yet.`;
  if (end.reason === 'error') return `The program stopped with an error: ${end.message}`;
  return 'The simulation was busy. Press Run again.';
}

/**
 * Why the claw never took hold of a parcel, in words a child can act on. The claw grips a parcel
 * that is between its open fingers, about 80 mm ahead of the wheels (76 to 86 mm, measured in the
 * simulation: ./units/claw.ts): a robot that drives into the parcel pushes it out of reach, and
 * one that stops short closes the claw on nothing.
 */
function missedGrip(
  parcel: {
    readonly id: string;
    readonly label: string;
    readonly xMm: number;
    readonly yMm: number;
  },
  result: SimResult,
  pushable: readonly { readonly id: string }[],
): string {
  const index = pushable.findIndex((each) => each.id === parcel.id);
  const end = index >= 0 ? result.frames.at(-1)?.objects?.[index] : undefined;
  const moved = end ? Math.hypot(end.xMm - parcel.xMm, end.yMm - parcel.yMm) : 0;
  if (moved > 15) {
    return `The claw did not grab the ${parcel.label}: the robot pushed it away first. Come at it straight, and stop with it between the open fingers, about 80 mm ahead of the wheels.`;
  }
  const nearest = Math.min(
    ...result.frames.map((frame) =>
      Math.hypot(frame.pose.xMm - parcel.xMm, frame.pose.yMm - parcel.yMm),
    ),
  );
  if (nearest > 95) {
    return `The claw did not grab the ${parcel.label}: the robot did not come close enough. At its closest, the middle of its wheels was ${Math.round(nearest)} mm from it. Stop with it about 80 mm ahead of the wheels.`;
  }
  return `The claw did not grab the ${parcel.label}. It grips a parcel between its open fingers, about 80 mm ahead of the wheels.`;
}

/** The stars for a passed level: three at `best` blocks or fewer, two up to two more. */
export function starsFor(blocks: number, best: number): number {
  if (blocks <= best) return 3;
  if (blocks <= best + 2) return 2;
  return 1;
}

export function checkRun(
  level: Level,
  result: SimResult,
  shape: ProgramShape,
  outline: Outline,
  trial: Trial = levelTrials(level)[0]!,
): Verdict {
  const { scene } = trial;
  const zone = (id: string) => scene.zones.find((each) => each.id === id);
  const last = result.frames.at(-1);
  const robotAt = (frame: NonNullable<typeof last>) =>
    rectCorners(outline, frame.pose.headingDeg, { x: frame.pose.xMm, y: frame.pose.yMm });
  const pushable = result.physics?.pushable ?? [];

  const goals = trial.goals.map((goal): GoalResult => {
    switch (goal.kind) {
      case 'robot-in': {
        const target = zone(goal.zone)!;
        const far = last ? distanceToZone(target, last.pose.xMm, last.pose.yMm) : Infinity;
        return far === 0
          ? { goal, ok: true, message: `The robot stopped in the ${target.label}.` }
          : {
              goal,
              ok: false,
              message: `The robot stopped ${howFar(far)} from the ${target.label}.`,
            };
      }
      case 'robot-inside': {
        const target = zone(goal.zone)!;
        const ok = last ? contains(zonePolygon(target), robotAt(last)) : false;
        return ok
          ? { goal, ok, message: `The whole robot is inside the ${target.label}.` }
          : { goal, ok, message: `Part of the robot is outside the ${target.label}.` };
      }
      case 'avoid': {
        const target = zone(goal.zone)!;
        const area = zonePolygon(target);
        const over = result.frames.some((frame) => overlaps(area, robotAt(frame)));
        return over
          ? { goal, ok: false, message: `The robot drove over the ${target.label}.` }
          : { goal, ok: true, message: `The robot kept off the ${target.label}.` };
      }
      case 'visit': {
        const target = zone(goal.zone)!;
        const passed = result.frames.some(
          (frame) => distanceToZone(target, frame.pose.xMm, frame.pose.yMm) === 0,
        );
        return passed
          ? { goal, ok: true, message: `The robot passed ${target.label}.` }
          : { goal, ok: false, message: `The robot did not pass ${target.label}.` };
      }
      case 'parcel-in': {
        const target = zone(goal.zone)!;
        const parcel = scene.parcels.find((each) => each.id === goal.parcel)!;
        const index = pushable.findIndex((each) => each.id === goal.parcel);
        const at = index >= 0 ? last?.objects?.[index] : undefined;
        const x = at?.xMm ?? parcel.xMm;
        const y = at?.yMm ?? parcel.yMm;
        const far = distanceToZone(target, x, y);
        return far === 0
          ? { goal, ok: true, message: `The ${parcel.label} is in the ${target.label}.` }
          : {
              goal,
              ok: false,
              message: `The ${parcel.label} is ${howFar(far)} from the ${target.label}.`,
            };
      }
      case 'parcel-inside':
      case 'parcel-off': {
        const target = zone(goal.zone)!;
        const parcel = scene.parcels.find((each) => each.id === goal.parcel)!;
        const index = pushable.findIndex((each) => each.id === goal.parcel);
        const at = index >= 0 ? last?.objects?.[index] : undefined;
        const half = parcel.sizeMm / 2;
        const box = rectCorners(
          { minX: -half, maxX: half, minY: -half, maxY: half },
          at?.turnDeg ?? 0,
          {
            x: at?.xMm ?? parcel.xMm,
            y: at?.yMm ?? parcel.yMm,
          },
        );
        if (goal.kind === 'parcel-inside') {
          return contains(zonePolygon(target), box)
            ? {
                goal,
                ok: true,
                message: `The whole ${parcel.label} is inside the ${target.label}.`,
              }
            : {
                goal,
                ok: false,
                message: `Part of the ${parcel.label} is outside the ${target.label}.`,
              };
        }
        return overlaps(zonePolygon(target), box)
          ? { goal, ok: false, message: `The ${parcel.label} is still on the ${target.label}.` }
          : { goal, ok: true, message: `The ${parcel.label} is off the ${target.label}.` };
      }
      case 'parcel-still': {
        const parcel = scene.parcels.find((each) => each.id === goal.parcel)!;
        const index = pushable.findIndex((each) => each.id === goal.parcel);
        const at = index >= 0 ? last?.objects?.[index] : undefined;
        const moved = at ? Math.hypot(at.xMm - parcel.xMm, at.yMm - parcel.yMm) : 0;
        return moved <= STILL_MM
          ? { goal, ok: true, message: `The ${parcel.label} stayed where it was.` }
          : {
              goal,
              ok: false,
              message: `The robot moved the ${parcel.label} ${howFar(moved)}: leave it where it is.`,
            };
      }
      case 'carried': {
        const parcel = scene.parcels.find((each) => each.id === goal.parcel)!;
        const held = (result.physics?.contacts ?? []).filter(
          (contact) =>
            (contact.kind === 'grip' || contact.kind === 'release') &&
            contact.what === parcel.label,
        );
        if (!held.some((contact) => contact.kind === 'grip')) {
          return { goal, ok: false, message: missedGrip(parcel, result, pushable) };
        }
        return held.at(-1)?.kind === 'release'
          ? { goal, ok: true, message: `The claw carried the ${parcel.label} and let it go.` }
          : {
              goal,
              ok: false,
              message: `The claw still holds the ${parcel.label}: open it at the end.`,
            };
      }
      case 'no-bump': {
        const names = new Set(scene.obstacles.map((each) => each.label));
        const hit = result.physics?.contacts.find(
          (contact) =>
            (contact.kind === 'touch' || contact.kind === 'stuck') && names.has(contact.what),
        );
        if (hit) return { goal, ok: false, message: `The robot bumped into the ${hit.what}.` };
        if (result.wallContacts.length > 0) {
          return { goal, ok: false, message: 'The robot bumped into the wall.' };
        }
        return { goal, ok: true, message: 'The robot did not bump into anything.' };
      }
      case 'uses': {
        const ok = shape.blocks.some((block) => block.type === goal.block);
        return ok
          ? { goal, ok, message: `The program uses “${goal.name}”.` }
          : { goal, ok, message: `Use the “${goal.name}” block.` };
      }
      case 'ends':
        return result.end.reason === 'finished'
          ? { goal, ok: true, message: 'The program ended by itself.' }
          : {
              goal,
              ok: false,
              message:
                'The program never ended: something in it ran until the time was up. “until the first one finishes” ends the other places when one is done.',
            };
      case 'light-blinks': {
        const changes = result.events.filter((event) => event.kind === 'light').length;
        return changes >= goal.times
          ? { goal, ok: true, message: `The light changed ${changes} times.` }
          : {
              goal,
              ok: false,
              message:
                changes === 0
                  ? `The light never changed. It should change at least ${goal.times} times.`
                  : `The light changed only ${changes === 1 ? 'once' : `${changes} times`}: at least ${goal.times} times.`,
            };
      }
      case 'never-touch':
        // A level with two robots checks this from the team's run (checkTeamRun).
        return { goal, ok: true, message: 'There is no other robot to touch.' };
      case 'facing': {
        const off = last ? turnBetween(last.pose.headingDeg, goal.headingDeg) : 180;
        return off <= goal.withinDeg
          ? { goal, ok: true, message: 'The robot ends facing the right way.' }
          : { goal, ok: false, message: `The robot ends ${Math.round(off)}° from the right way.` };
      }
    }
  });

  const ended = endWords(result, level.seconds ?? 30);
  const notes: string[] = [];
  if (!shape.hasStart) notes.push('Put the blocks under “when the program starts”.');
  if (shape.loose > 0) {
    notes.push(
      shape.loose === 1
        ? 'One block is not joined to the program, so it does not run.'
        : `${shape.loose} blocks are not joined to the program, so they do not run.`,
    );
  }
  const passed =
    (result.end.reason === 'finished' || result.end.reason === 'time') &&
    goals.every((each) => each.ok);
  const blocks = shape.blocks.length;
  return {
    passed,
    goals,
    ended,
    blocks,
    stars: passed ? starsFor(blocks, level.best) : 0,
    notes,
    timeMs: result.timeMs,
    score: scoreOf(goals),
  };
}

/** A robot's name at the start of a sentence: "The robot stopped …" → "Robot B stopped …". */
const named = (who: 'A' | 'B', message: string) => message.replace(/^The robot\b/, `Robot ${who}`);

/** Seconds, with one decimal: 2.8 s. */
const seconds = (ms: number) => `${(ms / 1000).toFixed(1)} s`;

/**
 * A run of a level with two robots (ADR 0026): each robot's goals on its own run (robot A's
 * those that name no robot, robot B's those that name it), the team's ("the robots never
 * touch"), and why a robot stood still: it waited for a message. Its blocks are both programs'.
 */
export function checkTeamRun(
  level: Level,
  team: TeamResult,
  shapes: { readonly a: ProgramShape; readonly b: ProgramShape },
  outline: Outline,
  trial: Trial = levelTrials(level)[0]!,
): Verdict {
  const [a, b] = team.robots;
  if (!a || !b) throw new Error('A level with two robots runs two.');
  const goalsOf = (who: 'A' | 'B') =>
    trial.goals.filter((goal) => goal.kind !== 'never-touch' && (goal.robot ?? 'A') === who);
  const forA = checkRun(level, a.result, shapes.a, outline, { ...trial, goals: goalsOf('A') });
  const forB = checkRun(level, b.result, shapes.b, outline, {
    ...trial,
    goals: goalsOf('B'),
    start: level.partner?.start ?? trial.start,
  });
  // As ../sim/team.ts neverTouch says, read here so the page does not load the team runner.
  const firstTouch = team.touches[0] ?? null;
  let nextA = 0;
  let nextB = 0;
  const goals = trial.goals.map((goal): GoalResult => {
    if (goal.kind === 'never-touch') {
      return firstTouch === null
        ? { goal, ok: true, message: 'The robots never touched.' }
        : {
            goal,
            ok: false,
            message: `The robots touched at ${seconds(firstTouch.at)}. Take turns: one waits for the other’s message.`,
          };
    }
    const who = goal.robot ?? 'A';
    const result = who === 'A' ? forA.goals[nextA++]! : forB.goals[nextB++]!;
    return { ...result, message: named(who, result.message) };
  });
  const ended =
    forA.ended && forA.ended === forB.ended
      ? forA.ended
      : [forA.ended && `Robot A: ${forA.ended}`, forB.ended && `Robot B: ${forB.ended}`]
          .filter(Boolean)
          .join(' ') || null;
  const waited = team.robots
    .filter((robot) => robot.waitingSince !== null)
    .map((robot) =>
      robot.waitingSince === 0
        ? `Robot ${robot.name} waited for a message the whole run.`
        : `Robot ${robot.name} waited for a message from ${seconds(robot.waitingSince!)} to the end.`,
    );
  const notes = [
    ...new Set([
      ...forA.notes.map((note) => `Robot A: ${note}`),
      ...forB.notes.map((note) => `Robot B: ${note}`),
    ]),
    ...waited,
  ];
  const ok = (result: SimResult) =>
    result.end.reason === 'finished' || result.end.reason === 'time';
  const passed = ok(a.result) && ok(b.result) && goals.every((each) => each.ok);
  const blocks = forA.blocks + forB.blocks;
  return {
    passed,
    goals,
    ended,
    blocks,
    stars: passed ? starsFor(blocks, level.best) : 0,
    notes,
    timeMs: team.timeMs,
    score: scoreOf(goals),
  };
}

/**
 * The lowest of several versions' scores, as a share of each one's most (a made level's
 * versions may have score sheets of different sizes); `null` when they have none. Full marks are
 * then full marks on every version.
 */
function lowestScore(scores: readonly (Score | null)[]): Score | null {
  const known = scores.filter((each): each is Score => each !== null);
  if (known.length === 0) return null;
  const share = (score: Score) => score.points / score.most;
  return known.reduce((low, each) => (share(each) < share(low) ? each : low));
}

/** One run of a level's program on one version of its mat. */
export interface TrialRun {
  readonly trial: Trial;
  /** The run, or robot A's in a level with two robots. */
  readonly result: SimResult;
  readonly verdict: Verdict;
  /** In a level with two robots (ADR 0026): the team's run, robot A's first. */
  readonly team?: TeamResult;
}

/**
 * The verdict over every version of the mat: passed when each run passed. With more than one
 * version, each failed goal says which version it was on.
 */
export function combineRuns(level: Level, runs: readonly TrialRun[]): Verdict {
  if (runs.length === 1) return runs[0]!.verdict;
  const named = (run: TrialRun, text: string) => `${run.trial.label}: ${text}`;
  const passed = runs.every((run) => run.verdict.passed);
  const blocks = runs[0]?.verdict.blocks ?? 0;
  return {
    passed,
    goals: runs.flatMap((run) =>
      run.verdict.goals.map((goal) => ({ ...goal, message: named(run, goal.message) })),
    ),
    ended:
      runs
        .filter((run) => run.verdict.ended)
        .map((run) => named(run, run.verdict.ended!))
        .join(' ') || null,
    blocks,
    stars: passed ? starsFor(blocks, level.best) : 0,
    notes: runs[0]?.verdict.notes ?? [],
    timeMs: Math.max(...runs.map((run) => run.verdict.timeMs)),
    score: lowestScore(runs.map((run) => run.verdict.score)),
  };
}
