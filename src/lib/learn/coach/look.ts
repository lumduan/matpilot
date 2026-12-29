/**
 * What the child is asked to look at (ADR 0039, step 2 of the four), and what is really there: the
 * robot at one moment of the child's own run, and the next place it has to reach. Everything here
 * is read from that run and from the level's goals, which the child can see too; nothing comes from
 * the search but the block, the kind of idea and the moment.
 */
import type { Pose } from '../../sim/engine';
import type { SimResult } from '../../sim/runner';
import { momentAt } from '../../sim/stepping';
import { firstVisit } from '../check';
import type { Goal, Trial } from '../level';
import type { Zone } from '../scene';
import type { Idea, Place } from './search';

/** Where the next place is, for the robot. */
export type Side = 'ahead' | 'left' | 'right' | 'behind' | 'here';
/** How far the robot got, compared with the next place. */
export type Reach = 'short' | 'level' | 'past';
export type LookAnswer = Side | Reach;

export const SIDES: readonly Side[] = ['ahead', 'left', 'right', 'behind', 'here'];
export const REACHES: readonly Reach[] = ['short', 'level', 'past'];

/**
 * `side`: for the robot, where is the next place it has to reach? `reach`: how far did it get?
 * How far is asked once a block that brings the robot somewhere is done; as a block is about to
 * start, and after a loop or beside a gap, the question is which way.
 */
export type Question = 'side' | 'reach';

const WHICH_WAY: ReadonlySet<Idea> = new Set(['missing', 'times']);

export const questionOf = ({ idea, moment }: Place): Question =>
  moment.when === 'before' || (WHICH_WAY.has(idea) && moment.when === 'after') ? 'side' : 'reach';

export const middleOf = (zone: Zone) => ({
  xMm: zone.xMm + zone.widthMm / 2,
  yMm: zone.yMm + zone.heightMm / 2,
});

/** How far a point is from a zone, mm: 0 inside it. */
export const distanceTo = (zone: Zone, xMm: number, yMm: number): number =>
  Math.hypot(
    Math.max(zone.xMm - xMm, 0, xMm - zone.xMm - zone.widthMm),
    Math.max(zone.yMm - yMm, 0, yMm - zone.yMm - zone.heightMm),
  );

/** The zone a goal sends the robot's middle to, or `null` for a goal that sends it nowhere. */
export function zoneToReach(goal: Goal, trial: Trial): Zone | null {
  if (
    goal.kind !== 'robot-in' &&
    goal.kind !== 'robot-inside' &&
    goal.kind !== 'visit' &&
    goal.kind !== 'stays'
  ) {
    return null;
  }
  return trial.scene.zones.find((zone) => zone.id === goal.zone) ?? null;
}

/**
 * The next place the robot has to reach at a moment of its run: the first flag it has not passed
 * yet, in the goals' order, and after them the place to end in.
 */
export function nextPlace(trial: Trial, frames: SimResult['frames'], timeMs: number): Zone | null {
  const flags = trial.goals.filter((goal) => goal.kind === 'visit');
  for (const goal of flags) {
    const zone = zoneToReach(goal, trial)!;
    const at = firstVisit(zone, frames);
    if (at === null || at > timeMs) return zone;
  }
  for (const goal of trial.goals) {
    const zone = goal.kind === 'visit' ? null : zoneToReach(goal, trial);
    if (zone) return zone;
  }
  return null;
}

const turnBetween = (from: number, to: number) => ((((to - from) % 360) + 540) % 360) - 180;

/**
 * Where a zone is for a robot standing there: every answer that is fair. Between two of them, such
 * as ahead and a little to the left, both are.
 */
export function sidesOf(pose: Pose, zone: Zone): readonly Side[] {
  if (distanceTo(zone, pose.xMm, pose.yMm) === 0) return ['here'];
  const middle = middleOf(zone);
  const bearing = (Math.atan2(middle.yMm - pose.yMm, middle.xMm - pose.xMm) * 180) / Math.PI;
  // Headings on a mat are counter-clockwise positive (ADR 0016), so a positive turn is to the left.
  const turn = turnBetween(pose.headingDeg, bearing);
  const size = Math.abs(turn);
  const out: Side[] = [];
  if (size <= 50) out.push('ahead');
  if (size >= 20 && size <= 160) out.push(turn > 0 ? 'left' : 'right');
  if (size >= 130) out.push('behind');
  return out;
}

/** Nearer the edge than this, both answers are fair, mm. */
const NEAR_EDGE_MM = 30;

/**
 * How far a robot that drove from `from` to `to` got, compared with a zone, along the way it drove:
 * every answer that is fair.
 */
export function reachesOf(from: Pose, to: Pose, zone: Zone): readonly Reach[] {
  const drove = Math.hypot(to.xMm - from.xMm, to.yMm - from.yMm);
  const facing = (to.headingDeg * Math.PI) / 180;
  const ux = drove > 5 ? (to.xMm - from.xMm) / drove : Math.cos(facing);
  const uy = drove > 5 ? (to.yMm - from.yMm) / drove : Math.sin(facing);
  const middle = middleOf(zone);
  const left = (middle.xMm - to.xMm) * ux + (middle.yMm - to.yMm) * uy;
  // Half the zone's length along that way.
  const half = (Math.abs(ux) * zone.widthMm + Math.abs(uy) * zone.heightMm) / 2;
  const out: Reach[] = [];
  if (left > half - NEAR_EDGE_MM) out.push('short');
  if (Math.abs(left) < half + NEAR_EDGE_MM) out.push('level');
  if (left < -half + NEAR_EDGE_MM) out.push('past');
  return out;
}

/** What there is to see at a place of the child's own run: the question, and its fair answers. */
export function lookAt(
  place: Place,
  trial: Trial,
  result: SimResult,
  /** When the block started. */
  startMs: number,
): { readonly question: Question; readonly fair: readonly LookAnswer[] } | null {
  const pose = momentAt(result.frames, result.events, place.moment.timeMs).pose;
  const from = momentAt(result.frames, result.events, startMs).pose;
  const zone = nextPlace(trial, result.frames, place.moment.timeMs);
  if (!pose || !from || !zone) return null;
  const question = questionOf(place);
  return {
    question,
    fair: question === 'side' ? sidesOf(pose, zone) : reachesOf(from, pose, zone),
  };
}
