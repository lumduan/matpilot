/**
 * Whose stars came with a link, on this device (ADR 0031, amendment of 2026-12-31). A link names
 * nobody: the learners here are told apart by their drawn face and by what they have already, and
 * the child says who they are. Whatever they say, nothing here is lost: each level keeps the better
 * result (./progress.ts mergeProgress), and no learner, name or face is taken away.
 */
import { freeFace, sameFace, type Face } from './faces';
import { faceOf, withFace, withLearner, type Learner, type Learners } from './learners';
import { levelProgress, mergeProgress, type Progress } from './progress';

/** What came: a face, and the levels passed as progress. */
export interface CameStars {
  readonly face: Face | null;
  readonly progress: Progress;
}

/** How many stars somebody would gain: 0 when they have every level at least as good already. */
export function starsGained(mine: Progress, came: Progress): number {
  let gained = 0;
  for (const [id, level] of Object.entries(came.levels)) {
    const own = levelProgress(mine, id);
    // A pass of theirs with no star is a pass all the same.
    gained += Math.max(level.stars - own.stars, own.passed ? 0 : 1, 0);
  }
  return gained;
}

export interface Choice {
  readonly learner: Learner;
  /** The stars they would gain. */
  readonly gains: number;
  /** They chose the face that came: one given to a learner who chose none says nothing. */
  readonly likely: boolean;
}

export type WhoseStars =
  /** Nobody has learned here yet: no question, only yes or no. */
  | { readonly kind: 'fresh'; readonly learner: Learner }
  /** The learner with this face has all of it: the link was opened before, or on its own device. */
  | { readonly kind: 'here'; readonly learner: Learner; readonly choices: readonly Choice[] }
  /** The learners here, those with the same face first, then the one learning now. */
  | { readonly kind: 'ask'; readonly choices: readonly Choice[] };

export function whoseStars(
  { list, current }: Learners,
  progressHere: (id: string) => Progress,
  came: CameStars,
): WhoseStars {
  const only = list.length === 1 ? list[0]! : null;
  if (only && only.name.trim() === '') {
    const mine = progressHere(only.id);
    if (Object.keys(mine.levels).length === 0) return { kind: 'fresh', learner: only };
  }
  const rank = (choice: Choice) =>
    (choice.likely ? 0 : 2) + (choice.learner.id === current ? 0 : 1);
  const choices = list
    .map((learner): Choice => ({
      learner,
      gains: starsGained(progressHere(learner.id), came.progress),
      likely: came.face !== null && !!learner.face && sameFace(learner.face, came.face),
    }))
    .sort((a, b) => rank(a) - rank(b));
  const same = choices.find(
    ({ learner, gains }) => gains === 0 && came.face && sameFace(faceOf(learner), came.face),
  );
  return same ? { kind: 'here', learner: same.learner, choices } : { kind: 'ask', choices };
}

/** Who the stars go to: a learner here, by id, or a new one with the id made for them. */
export type StarsTo = { readonly learner: string } | { readonly newLearner: string };

export interface StarsTaken {
  /** The learners afterwards, the one who got the stars shown. */
  readonly learners: Learners;
  readonly learner: Learner;
  /** Their progress to keep. */
  readonly progress: Progress;
  readonly gained: number;
}

/**
 * The stars given to one learner; `null` when that learner is not here, or there is no room for a
 * new one. Somebody new gets the face that came, and so does a learner here who has chosen neither a
 * name nor a face; one chosen here stays.
 */
export function takeStars(
  here: Learners,
  progressHere: (id: string) => Progress,
  came: CameStars,
  to: StarsTo,
): StarsTaken | null {
  let learners = here;
  let id: string;
  if ('newLearner' in to) {
    id = to.newLearner;
    learners = withLearner(here, '', id, came.face ?? freeFace(here.list.map(faceOf)));
    if (learners === here) return null;
  } else {
    id = to.learner;
    const mine = here.list.find((each) => each.id === id);
    if (!mine) return null;
    const unnamed = !mine.face && mine.name.trim() === '';
    if (came.face && unnamed && !sameFace(faceOf(mine), came.face)) {
      learners = withFace(here, id, came.face);
    }
    learners = { ...learners, current: id };
  }
  const mine = 'newLearner' in to ? { levels: {} } : progressHere(id);
  return {
    learners,
    learner: learners.list.find((each) => each.id === id)!,
    progress: mergeProgress(mine, came.progress),
    gained: starsGained(mine, came.progress),
  };
}
