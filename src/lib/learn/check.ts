/**
 * Whether a run passes a Learn level (ADR 0022), from what the simulation reports: where the
 * robot ended and how it was turned, where every parcel ended, what it touched, and the program's
 * blocks. Each goal says, in a child's words, what happened, so a failed run says what to fix.
 */
import { contains, gapBetween, overlaps, rectCorners, type Polygon } from '../geometry/rect';
import type { SimResult } from '../sim/runner';
import type { Frame, SimContact } from '../sim/engine';
import type { TeamResult } from '../sim/team';
import { levelTrials, type Goal, type Level, type Trial } from './level';
import type { ProgramShape } from './program';
import { say, sayAll, type Said } from './said';
import type { Zone } from './scene';
import { cleanCount, cleaningOf } from './tiles';
import { blockText } from '../blocks/language';
import { whySaid, whyStopped } from '../blocks/why-stopped';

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
  /** What happened, in English (`say(said)`). */
  readonly message: string;
  /** What happened, to say in any language (./said.ts). */
  readonly said: Said;
}

/** A goal's result, its English kept beside what it says. */
const goalResult = (goal: Goal, ok: boolean, said: Said): GoalResult => ({
  goal,
  ok,
  said,
  message: say(said),
});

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
  /** Why the run did not finish, when it did not; `null` when it did. In English. */
  readonly ended: string | null;
  /** The same, to say in any language: none when it finished. */
  readonly endedSaid: readonly Said[];
  /** The blocks that ran. */
  readonly blocks: number;
  /** 1 to 3 when passed, else 0. */
  readonly stars: number;
  /** Something to know, such as blocks that are not joined and so do not run. In English. */
  readonly notes: readonly string[];
  /** The same, to say in any language. */
  readonly notesSaid: readonly Said[];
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

/** The score, to say: "Score: 60 of 100 points." */
export function scoreSaid(score: Score, versions = 1): readonly Said[] {
  const { points, most } = score;
  return [
    versions > 1
      ? { key: 'check.scoreLowest', values: { points, most, versions } }
      : { key: 'check.score', values: { points, most } },
    ...(points === most ? [{ key: 'check.fullMarks' } as const] : []),
    ...(score.waiting > 0 ? [{ key: 'check.waiting', values: { n: score.waiting } } as const] : []),
  ];
}

/** The score in English words: "Score: 60 of 100 points." */
export const scoreWords = (score: Score, versions = 1): string =>
  sayAll(scoreSaid(score, versions));

/**
 * How long a passed run took, for a level with its own time limit (the missions' two minutes, as
 * at WRO): "The run took 41 s of the 120 s allowed." `null` for the other levels.
 */
export function timeSaid(level: Level, verdict: Verdict): Said | null {
  if (!level.seconds || !verdict.passed) return null;
  const seconds = Math.max(1, Math.round(verdict.timeMs / 1000));
  return { key: 'check.took', values: { seconds, allowed: level.seconds } };
}

/** The same in English words. */
export function timeWords(level: Level, verdict: Verdict): string | null {
  const said = timeSaid(level, verdict);
  return said && say(said);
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

/**
 * A parcel counts as carried when it went at least this far, mm, between the claw's grip and the
 * release after it. A claw that opens as soon as it has closed has not carried anything, even when
 * its open fingers then sweep the parcel along (the SPIKE Prime set's L-shaped fingers do).
 */
export const CARRIED_MM = 50;

/** The farthest a parcel went while the claw held it, mm, from the run's grips and releases. */
function carriedMm(held: readonly SimContact[], frames: readonly Frame[], index: number): number {
  const at = (t: number) => {
    const frame = frames.find((each) => each.t >= t) ?? frames.at(-1);
    return frame?.objects?.[index];
  };
  let most = 0;
  held.forEach((contact, k) => {
    const release = held[k + 1];
    if (contact.kind !== 'grip' || release?.kind !== 'release') return;
    const from = at(contact.t);
    const to = at(release.t);
    if (from && to) most = Math.max(most, Math.hypot(to.xMm - from.xMm, to.yMm - from.yMm));
  });
  return most;
}

/** How far a point is from a zone, mm (0 inside). */
function distanceToZone(zone: Zone, x: number, y: number): number {
  const dx = Math.max(zone.xMm - x, 0, x - (zone.xMm + zone.widthMm));
  const dy = Math.max(zone.yMm - y, 0, y - (zone.yMm + zone.heightMm));
  return Math.hypot(dx, dy);
}

/**
 * When the robot's middle (the point between its wheels) first passed over the zone, its edge
 * counting: the time of the run's first frame with it there, ms, or `null` when it never did.
 * This is a "visit" goal's rule (`checkRun`), and the page shows a zone as visited by it
 * (`visitsOf`), so what the page shows and what the check says cannot disagree.
 */
export function firstVisit(zone: Zone, frames: SimResult['frames']): number | null {
  for (const frame of frames) {
    if (distanceToZone(zone, frame.pose.xMm, frame.pose.yMm) === 0) return frame.t;
  }
  return null;
}

/**
 * The zones a version of the mat's "visit" goals name and the mat shows (a flag to pass on the
 * way, not a hidden place), each once, in the order the goals name them.
 */
export function visitZones(trial: Trial): Zone[] {
  const ids = [
    ...new Set(trial.goals.flatMap((goal) => (goal.kind === 'visit' ? [goal.zone] : []))),
  ];
  return ids.flatMap((id) => {
    const zone = trial.scene.zones.find((each) => each.id === id);
    return zone && !zone.hidden ? [zone] : [];
  });
}

/** A robot this near to where it ends, mm, has settled there (a "stays" goal). */
const SETTLED_MM = 5;

/**
 * How a run came to rest in a zone: a "stays" goal's rule. `came`: when the robot's middle first
 * came into it (`firstVisit`), or `null`; `settled`: from when it stood still in it until the run's
 * end, or `null` when it did not end in it. Standing still: within `SETTLED_MM` of where it ends.
 */
export function settledIn(
  zone: Zone,
  frames: SimResult['frames'],
): { readonly came: number | null; readonly settled: number | null } {
  const came = firstVisit(zone, frames);
  const end = frames.at(-1)?.pose;
  let settled: number | null = null;
  for (const { t, pose } of frames) {
    const there =
      end !== undefined &&
      Math.hypot(pose.xMm - end.xMm, pose.yMm - end.yMm) <= SETTLED_MM &&
      distanceToZone(zone, pose.xMm, pose.yMm) === 0;
    settled = there ? (settled ?? t) : null;
  }
  return { came, settled };
}

/** A zone a "visit" goal names, and when the run did it. */
export interface Visit {
  readonly zone: Zone;
  /** When the run met every "visit" goal that names the zone, ms; `null` when it did not. */
  readonly at: number | null;
}

/**
 * The zones of `visitZones`, each with when the run met its "visit" goals, by `firstVisit`, the
 * check's own rule. `runs` is the run, or a team's runs, robot A's first: a goal about robot B is
 * met by robot B's run, as `checkTeamRun` checks it, and a zone that goals about both robots name
 * is visited when both have been there.
 */
export function visitsOf(trial: Trial, runs: readonly SimResult[]): Visit[] {
  const [a, b] = runs;
  return visitZones(trial).map((zone) => {
    const times = trial.goals
      .filter((goal) => goal.kind === 'visit' && goal.zone === zone.id)
      // As checkRun: one robot's run meets every goal; in a team, robot B's goals are its own.
      .map((goal) => {
        const run = goal.robot === 'B' && b ? b : a;
        return run ? firstVisit(zone, run.frames) : null;
      });
    return {
      zone,
      at: times.some((at) => at === null) ? null : Math.max(...(times as number[])),
    };
  });
}

/** How long a visited zone takes to fade as the run plays, ms of the run's own time. */
export const VISIT_FADE_MS = 300;

/**
 * How faded each visited zone is at `time` (ms of the run), 0 (as the mat shows it) to 1: 0 before
 * the run visits it, 1 from then on. While the run plays (`fading`), it fades in over
 * VISIT_FADE_MS of the run's time; paused, stepped to or jumped to, it is all there at once.
 */
export function visitFades(visits: readonly Visit[], time: number, fading: boolean): number[] {
  return visits.map(({ at }) => {
    if (at === null || time < at) return 0;
    return fading ? Math.min(1, (time - at) / VISIT_FADE_MS) : 1;
  });
}

/**
 * Whether the run, played on from `from` to `to` (ms), first visits a zone on the way: true once
 * for any number of zones, and never when the time goes back. Leaving a zone and coming back to
 * it is no first visit.
 */
export function visitReached(visits: readonly Visit[], from: number, to: number): boolean {
  return visits.some(({ at }) => at !== null && from < at && at <= to);
}

/** Slower than this between two frames, mm/s, the robot counts as standing still. */
const STANDING_MM_S = 1;
/** How far back a stop looks for the speed it stopped from, ms: two of the run's frames. */
const BEFORE_STOP_MS = 40;

/** The robot's middle's speed between each frame and the one before, mm/s, at the later's time. */
function speedsOf(frames: readonly Frame[]): { readonly t: number; readonly mmS: number }[] {
  return frames.slice(1).flatMap((frame, i) => {
    const before = frames[i]!;
    const seconds = (frame.t - before.t) / 1000;
    if (seconds <= 0) return [];
    const mm = Math.hypot(frame.pose.xMm - before.pose.xMm, frame.pose.yMm - before.pose.yMm);
    return [{ t: frame.t, mmS: mm / seconds }];
  });
}

/**
 * Each time the robot stopped, the `stop-gently` goal's rule (ADR 0033, project 2): when, ms, and
 * how fast it was going just before, mm/s (the fastest of the run's frames in the 40 ms before).
 * A stop is a frame where it stands still after one where it moved; when the program ended by
 * itself while the robot was moving, its end stopped the robot (the program's `finally`) and is a
 * stop too. A run stopped by its time limit did not stop the robot.
 */
export function stopsOf(result: SimResult): { readonly at: number; readonly fromMmS: number }[] {
  const speeds = speedsOf(result.frames);
  const before = (index: number) => {
    const at = speeds[index]!.t;
    let fastest = 0;
    for (let k = index - 1; k >= 0 && at - speeds[k]!.t <= BEFORE_STOP_MS; k--) {
      fastest = Math.max(fastest, speeds[k]!.mmS);
    }
    return fastest;
  };
  const stops: { at: number; fromMmS: number }[] = [];
  speeds.forEach((speed, index) => {
    if (index > 0 && speed.mmS < STANDING_MM_S && speeds[index - 1]!.mmS >= STANDING_MM_S) {
      stops.push({ at: speed.t, fromMmS: before(index) });
    }
  });
  const last = speeds.at(-1);
  if (result.end.reason === 'finished' && last && last.mmS >= STANDING_MM_S) {
    stops.push({ at: last.t, fromMmS: Math.max(last.mmS, before(speeds.length - 1)) });
  }
  return stops;
}

/** The difference between two headings, degrees, 0 to 180. */
const turnBetween = (a: number, b: number) => {
  const d = ((((a - b) % 360) + 540) % 360) - 180;
  return Math.abs(d);
};

/** How the run ended, to say, when it did not finish. */
function endSaid(result: SimResult, seconds: number): Said | null {
  const end = result.end;
  if (end.reason === 'finished') return null;
  if (end.reason === 'time') return { key: 'check.timeUp', values: { seconds } };
  if (end.reason === 'unsupported') return { key: 'check.unsupported', values: { what: end.what } };
  if (end.reason === 'error') {
    // In words a child can act on, for the errors MatPilot knows (../blocks/why-stopped.ts).
    const why = whyStopped(end.message, result.trace ?? []);
    return why ? whySaid(why) : { key: 'check.error', values: { message: end.message } };
  }
  return { key: 'check.busy' };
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
): Said {
  const name = { label: parcel.label };
  const index = pushable.findIndex((each) => each.id === parcel.id);
  const end = index >= 0 ? result.frames.at(-1)?.objects?.[index] : undefined;
  const moved = end ? Math.hypot(end.xMm - parcel.xMm, end.yMm - parcel.yMm) : 0;
  if (moved > 15) {
    return { key: 'check.gripPushed', values: { parcel: name } };
  }
  const nearest = Math.min(
    ...result.frames.map((frame) =>
      Math.hypot(frame.pose.xMm - parcel.xMm, frame.pose.yMm - parcel.yMm),
    ),
  );
  if (nearest > 95) {
    return { key: 'check.gripFar', values: { parcel: name, n: Math.round(nearest) } };
  }
  return { key: 'check.gripMissed', values: { parcel: name } };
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
        const where = { label: target.label };
        if (far === 0)
          return goalResult(goal, true, { key: 'check.robotIn', values: { zone: where } });
        // Its front is in already, which looks like enough: say what it is measured by.
        const partly = last ? overlaps(zonePolygon(target), robotAt(last)) : false;
        return goalResult(goal, false, {
          key: partly ? 'check.middleFrom' : 'check.robotFrom',
          values: { zone: where, far: { mm: far } },
        });
      }
      case 'robot-inside': {
        const target = zone(goal.zone)!;
        const ok = last ? contains(zonePolygon(target), robotAt(last)) : false;
        return goalResult(goal, ok, {
          key: ok ? 'check.robotInside' : 'check.robotOutside',
          values: { zone: { label: target.label } },
        });
      }
      case 'avoid': {
        const target = zone(goal.zone)!;
        const area = zonePolygon(target);
        const over = result.frames.some((frame) => overlaps(area, robotAt(frame)));
        return goalResult(goal, !over, {
          key: over ? 'check.droveOver' : 'check.keptOff',
          values: { zone: { label: target.label } },
        });
      }
      case 'visit': {
        const target = zone(goal.zone)!;
        // The page fades the zone by the same rule (`visitsOf`).
        const passed = firstVisit(target, result.frames) !== null;
        return goalResult(goal, passed, {
          key: passed ? 'check.passed' : 'check.notPassed',
          values: { zone: { label: target.label } },
        });
      }
      case 'parcel-in': {
        const target = zone(goal.zone)!;
        const parcel = scene.parcels.find((each) => each.id === goal.parcel)!;
        const index = pushable.findIndex((each) => each.id === goal.parcel);
        const at = index >= 0 ? last?.objects?.[index] : undefined;
        const x = at?.xMm ?? parcel.xMm;
        const y = at?.yMm ?? parcel.yMm;
        const far = distanceToZone(target, x, y);
        const values = { parcel: { label: parcel.label }, zone: { label: target.label } };
        return far === 0
          ? goalResult(goal, true, { key: 'check.parcelIn', values })
          : goalResult(goal, false, {
              key: 'check.parcelFrom',
              values: { ...values, far: { mm: far } },
            });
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
        const values = { parcel: { label: parcel.label }, zone: { label: target.label } };
        if (goal.kind === 'parcel-inside') {
          const inside = contains(zonePolygon(target), box);
          return goalResult(goal, inside, {
            key: inside ? 'check.parcelInside' : 'check.parcelOutside',
            values,
          });
        }
        const on = overlaps(zonePolygon(target), box);
        return goalResult(goal, !on, {
          key: on ? 'check.parcelStillOn' : 'check.parcelOff',
          values,
        });
      }
      case 'parcel-still': {
        const parcel = scene.parcels.find((each) => each.id === goal.parcel)!;
        const index = pushable.findIndex((each) => each.id === goal.parcel);
        const at = index >= 0 ? last?.objects?.[index] : undefined;
        const moved = at ? Math.hypot(at.xMm - parcel.xMm, at.yMm - parcel.yMm) : 0;
        const name = { label: parcel.label };
        return moved <= STILL_MM
          ? goalResult(goal, true, { key: 'check.parcelStayed', values: { parcel: name } })
          : goalResult(goal, false, {
              key: 'check.parcelMoved',
              values: { parcel: name, far: { mm: moved } },
            });
      }
      case 'carried': {
        const parcel = scene.parcels.find((each) => each.id === goal.parcel)!;
        const held = (result.physics?.contacts ?? []).filter(
          (contact) =>
            (contact.kind === 'grip' || contact.kind === 'release') &&
            contact.what === parcel.label,
        );
        if (!held.some((contact) => contact.kind === 'grip')) {
          return goalResult(goal, false, missedGrip(parcel, result, pushable));
        }
        const name = { parcel: { label: parcel.label } };
        if (held.at(-1)?.kind !== 'release') {
          return goalResult(goal, false, { key: 'check.stillHolds', values: name });
        }
        const index = pushable.findIndex((each) => each.id === goal.parcel);
        const carried = index >= 0 ? carriedMm(held, result.frames, index) : CARRIED_MM;
        return carried >= CARRIED_MM
          ? goalResult(goal, true, { key: 'check.carried', values: name })
          : goalResult(goal, false, { key: 'check.letGoTooSoon', values: name });
      }
      case 'no-bump': {
        const names = new Set(scene.obstacles.map((each) => each.label));
        const hit = result.physics?.contacts.find(
          (contact) =>
            (contact.kind === 'touch' || contact.kind === 'stuck') && names.has(contact.what),
        );
        if (hit) {
          return goalResult(goal, false, {
            key: 'check.bumped',
            values: { thing: { label: hit.what } },
          });
        }
        if (result.wallContacts.length > 0) {
          return goalResult(goal, false, { key: 'check.bumpedWall' });
        }
        return goalResult(goal, true, { key: 'check.noBump' });
      }
      case 'uses': {
        const ok = shape.blocks.some(
          (block) =>
            block.type === goal.block &&
            Object.entries(goal.fields ?? {}).every(
              ([name, value]) => block.fields?.[name] === value,
            ),
        );
        return goalResult(goal, ok, {
          key: ok ? 'check.uses' : 'check.use',
          // The block's name in the blocks' language (ADR 0029, step 3).
          values: { name: blockText(goal.name) },
        });
      }
      case 'ends':
        return result.end.reason === 'finished'
          ? goalResult(goal, true, { key: 'check.ended' })
          : goalResult(goal, false, { key: 'check.neverEnded' });
      case 'light-blinks': {
        const changes = result.events.filter((event) => event.kind === 'light').length;
        const times = goal.times;
        return changes >= times
          ? goalResult(goal, true, { key: 'check.lightChanged', values: { n: changes } })
          : goalResult(goal, false, {
              key:
                changes === 0
                  ? 'check.lightNever'
                  : changes === 1
                    ? 'check.lightOnce'
                    : 'check.lightOnly',
              values: { n: changes, times },
            });
      }
      case 'never-touch':
      case 'keep-gap':
        // A level with two robots checks this from the team's run (checkTeamRun).
        return goalResult(goal, true, { key: 'check.noOther' });
      case 'stop-gently': {
        const hard = stopsOf(result).find((stop) => stop.fromMmS > goal.mmS);
        return hard
          ? goalResult(goal, false, {
              key: 'check.stoppedHard',
              values: { at: { ms: hard.at }, n: Math.round(hard.fromMmS), limit: goal.mmS },
            })
          : goalResult(goal, true, { key: 'check.stoppedGently' });
      }
      case 'clean': {
        const cleaning = cleaningOf(scene, result.frames);
        const n = cleaning ? cleanCount(cleaning) : 0;
        const values = { n, total: cleaning?.tiles.length ?? 0, least: goal.tiles };
        return goalResult(goal, n >= goal.tiles, {
          key: n >= goal.tiles ? 'check.cleaned' : 'check.cleanedOnly',
          values,
        });
      }
      case 'stays': {
        const target = zone(goal.zone)!;
        const { came, settled } = settledIn(target, result.frames);
        const values = { zone: { label: target.label }, n: goal.seconds };
        if (came === null) return goalResult(goal, false, { key: 'check.neverCame', values });
        if (settled === null) {
          return goalResult(goal, false, {
            key: 'check.cameAndLeft',
            values: { ...values, at: { ms: came } },
          });
        }
        // The last frame is the run's end: a robot that stands still is in it.
        const ok = last!.t - settled >= goal.seconds * 1000;
        return goalResult(goal, ok, {
          key: ok ? 'check.stayed' : 'check.settledTooLate',
          values: { ...values, at: { ms: settled } },
        });
      }
      case 'facing': {
        const off = last ? turnBetween(last.pose.headingDeg, goal.headingDeg) : 180;
        return off <= goal.withinDeg
          ? goalResult(goal, true, { key: 'check.facing' })
          : goalResult(goal, false, {
              key: 'check.facingOff',
              values: { deg: Math.round(off) },
            });
      }
    }
  });

  // A robot that must come to a place and stay there runs till the time is up, passed or not: that
  // the time was up is no news then, and would hide what it missed.
  const staysOn = level.goals.some((goal) => goal.kind === 'stays') && result.end.reason === 'time';
  const ended = staysOn ? null : endSaid(result, level.seconds ?? 30);
  const notes: Said[] = [];
  if (!shape.hasStart) notes.push({ key: 'check.noStart' });
  // Run is the first thing a child on a phone sees: the blocks are under it.
  else if (shape.blocks.length === 0 && shape.loose === 0) notes.push({ key: 'check.noBlocks' });
  if (shape.loose > 0) {
    notes.push(
      shape.loose === 1
        ? { key: 'check.looseOne' }
        : { key: 'check.looseMany', values: { n: shape.loose } },
    );
  }
  const passed =
    (result.end.reason === 'finished' || result.end.reason === 'time') &&
    goals.every((each) => each.ok);
  const blocks = shape.blocks.length;
  return {
    passed,
    goals,
    ended: ended && say(ended),
    endedSaid: ended ? [ended] : [],
    blocks,
    stars: passed ? starsFor(blocks, level.best) : 0,
    notes: notes.map((note) => say(note)),
    notesSaid: notes,
    timeMs: result.timeMs,
    score: scoreOf(goals),
  };
}

/**
 * The widest gap between robot A's outline and robot B's over a team's run, mm, and when: the
 * `keep-gap` goal's rule (ADR 0033, project 2). Each of robot A's frames is set beside robot B's
 * at the same time (the robots share one clock); 0 while they touch.
 */
export function widestGap(
  team: TeamResult,
  outline: Outline,
): { readonly mm: number; readonly at: number } {
  const [a, b] = team.robots;
  if (!a || !b) throw new Error('A gap is between two robots.');
  const bAt = new Map(b.result.frames.map((frame) => [frame.t, frame.pose]));
  const lastB = b.result.frames.at(-1)?.pose;
  const box = (pose: Frame['pose']) =>
    rectCorners(outline, pose.headingDeg, { x: pose.xMm, y: pose.yMm });
  let widest = { mm: 0, at: 0 };
  for (const frame of a.result.frames) {
    const other = bAt.get(frame.t) ?? lastB;
    if (!other) continue;
    const mm = gapBetween(box(frame.pose), box(other));
    if (mm > widest.mm) widest = { mm, at: frame.t };
  }
  return widest;
}

/** A robot's sentence: "Robot A stopped because …", or its name in front: "Robot A: …". */
const robotSays = (who: 'A' | 'B', said: Said): Said =>
  said.key === 'why.both'
    ? { ...said, who }
    : { key: 'check.robotSays', values: { who, said: { said } } };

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
    trial.goals.filter(
      (goal) =>
        goal.kind !== 'never-touch' && goal.kind !== 'keep-gap' && (goal.robot ?? 'A') === who,
    );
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
        ? goalResult(goal, true, { key: 'check.neverTouched' })
        : goalResult(goal, false, { key: 'check.touched', values: { at: { ms: firstTouch.at } } });
    }
    if (goal.kind === 'keep-gap') {
      if (firstTouch !== null) {
        return goalResult(goal, false, {
          key: 'check.ranInto',
          values: { at: { ms: firstTouch.at } },
        });
      }
      const widest = widestGap(team, outline);
      return widest.mm > goal.maxMm
        ? goalResult(goal, false, {
            key: 'check.fellBehind',
            values: { far: { mm: widest.mm }, at: { ms: widest.at } },
          })
        : goalResult(goal, true, { key: 'check.keptGap', values: { limit: { mm: goal.maxMm } } });
    }
    const who = goal.robot ?? 'A';
    const result = who === 'A' ? forA.goals[nextA++]! : forB.goals[nextB++]!;
    // "The robot stopped …" becomes "Robot B stopped …".
    return goalResult(result.goal, result.ok, { ...result.said, who });
  });
  const endedSaid: readonly Said[] =
    forA.ended && forA.ended === forB.ended
      ? forA.endedSaid
      : [
          ...forA.endedSaid.map((said) => robotSays('A', said)),
          ...forB.endedSaid.map((said) => robotSays('B', said)),
        ];
  const waited = team.robots
    .filter((robot) => robot.waitingSince !== null)
    .map((robot): Said =>
      robot.waitingSince === 0
        ? { key: 'check.waitedAll', values: { who: robot.name } }
        : { key: 'check.waitedFrom', values: { who: robot.name, at: { ms: robot.waitingSince! } } },
    );
  // The same note for both robots once.
  const robotNotes = [
    ...forA.notesSaid.map((note) => robotSays('A', note)),
    ...forB.notesSaid.map((note) => robotSays('B', note)),
  ].filter((note, index, all) => all.findIndex((each) => say(each) === say(note)) === index);
  const notesSaid = [...robotNotes, ...waited];
  const ok = (result: SimResult) =>
    result.end.reason === 'finished' || result.end.reason === 'time';
  const passed = ok(a.result) && ok(b.result) && goals.every((each) => each.ok);
  const blocks = forA.blocks + forB.blocks;
  return {
    passed,
    goals,
    ended: sayAll(endedSaid) || null,
    endedSaid,
    blocks,
    stars: passed ? starsFor(blocks, level.best) : 0,
    notes: notesSaid.map((note) => say(note)),
    notesSaid,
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
  // Each sentence says the version of the mat it happened on: "Green card: …".
  const trials = levelTrials(level);
  const onVersion = (run: TrialRun, index: number, said: Said): Said => {
    const place = trials.indexOf(run.trial);
    return { ...said, version: { index: place >= 0 ? place : index, label: run.trial.label } };
  };
  const passed = runs.every((run) => run.verdict.passed);
  const blocks = runs[0]?.verdict.blocks ?? 0;
  const endedSaid = runs.flatMap((run, index) =>
    run.verdict.endedSaid.map((said) => onVersion(run, index, said)),
  );
  return {
    passed,
    goals: runs.flatMap((run, index) =>
      run.verdict.goals.map((goal) =>
        goalResult(goal.goal, goal.ok, onVersion(run, index, goal.said)),
      ),
    ),
    ended: sayAll(endedSaid) || null,
    endedSaid,
    blocks,
    stars: passed ? starsFor(blocks, level.best) : 0,
    notes: runs[0]?.verdict.notes ?? [],
    notesSaid: runs[0]?.verdict.notesSaid ?? [],
    timeMs: Math.max(...runs.map((run) => run.verdict.timeMs)),
    score: lowestScore(runs.map((run) => run.verdict.score)),
  };
}
