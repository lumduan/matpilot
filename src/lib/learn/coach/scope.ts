/**
 * Where the thinking helper is (ADR 0039, steps 26a and 26b): the levels where the child's own
 * program runs with nothing to push, and where, in the measurement, it seldom pointed at a wrong
 * block. On every other level nothing of it is shown or loaded: a level's page imports only this
 * file, and the rest when it is one of these.
 *
 * **A level gets the helper by being measured**, never by being new: ./measure.test.ts writes what
 * it found to ./measured.json, and ./scope.test.ts fails for a level that could have the helper
 * and has no row there, or whose row does not allow what this list says.
 */
import type { Level } from '../level';

/** By unit or project: the numbers of its levels with the helper. */
const COACHED: Readonly<Record<string, readonly number[]>> = {
  moves: [1, 2, 3, 5, 6, 8, 10],
  loops: [1, 2, 3, 5, 6, 7, 8, 10, 11],
  sensors: [1, 2, 3, 4, 6, 7, 9, 10, 11],
  lines: [1, 2, 3, 4, 5, 6, 9, 10, 11],
  functions: [1, 2, 3, 5, 6, 8, 9, 10, 11],
  variables: [1, 2, 3, 5, 6, 7, 8, 9, 10, 11],
  // A block that drives by the controller has no change: here it asks, and says it does not know.
  controller: [1, 2],
  sure: [1, 2, 3, 4, 5, 6, 8, 9, 10, 11, 12, 13],
  inputs: [1, 2, 3, 5, 6, 7, 8, 9, 10],
  parking: [1, 2, 3, 5, 7, 8, 9, 10],
  tables: [4],
  together: [3, 4, 9],
  events: [1, 3, 5, 6],
  where: [1, 2, 3, 4, 5, 7],
  lane: [1, 2, 3, 4],
  cruise: [1, 2],
  tunnel: [1, 2, 3, 4],
  vacuum: [1],
  minutes: [1, 3],
  shower: [1, 2, 3, 4],
};

export const COACHED_LEVELS: readonly string[] = Object.entries(COACHED).flatMap(([unit, levels]) =>
  levels.map((level) => `${unit}-${level}`),
);

/** Whether the thinking helper is on this level's page. */
export const coachHelps = (level: Pick<Level, 'id'>): boolean => COACHED_LEVELS.includes(level.id);
