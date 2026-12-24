/**
 * Where the thinking helper is (ADR 0039, step 26a): the seven levels of unit 1 with nothing to
 * push. On every other level nothing of it is shown or loaded: a level's page imports only this
 * file, and the rest when it is one of these.
 */
import type { Level } from '../level';

export const COACHED_LEVELS: readonly string[] = [
  'moves-1',
  'moves-2',
  'moves-3',
  'moves-5',
  'moves-6',
  'moves-8',
  'moves-10',
];

/** Whether the thinking helper is on this level's page. */
export const coachHelps = (level: Pick<Level, 'id'>): boolean => COACHED_LEVELS.includes(level.id);
