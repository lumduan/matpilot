import { describe, expect, it } from 'vitest';
import { onlyLearner, withLearner, without, type Learners } from './learners';
import {
  PAIR_LASTS_MS,
  atLevel,
  changedOver,
  newPair,
  pairText,
  readPair,
  stillHere,
  tells,
  withSharedPass,
} from './pair';
import {
  NO_PROGRESS,
  levelProgress,
  nextToDo,
  withPass,
  withPlayed,
  withProgram,
} from './progress';
import type { WorkspaceState } from './program';

const NOW = Date.UTC(2027, 0, 11, 3);
const PAIR = newPair('first', 'ton00001', NOW);
const TWO: Learners = {
  ...withLearner(onlyLearner('Ploy'), 'Ton', 'ton00001'),
  current: 'first',
};
const program = (n: number) =>
  ({ blocks: { blocks: [{ type: 'mp_move', x: n }] } }) as WorkspaceState;
const IDS = ['moves-1', 'moves-2', 'moves-3', 'moves-4'];

describe('two at one computer', () => {
  it('starts with the one whose page it is pressing, and the friend telling', () => {
    expect([PAIR.hands, tells(PAIR)]).toEqual(['first', 'ton00001']);
    const over = changedOver(PAIR);
    expect([over.hands, tells(over)]).toEqual(['ton00001', 'first']);
    expect(changedOver(over)).toEqual(PAIR);
  });

  it('changes over at another level after a pass, once, and not at the same one', () => {
    const passed = { ...PAIR, passed: 'moves-1' };
    expect(atLevel(PAIR, 'moves-2')).toBe(PAIR);
    expect(atLevel(passed, 'moves-1')).toBe(passed);
    const next = atLevel(passed, 'moves-2');
    expect(next.hands).toBe('ton00001');
    expect(atLevel(next, 'moves-3')).toBe(next);
  });

  it('is not changed back at the next level when they changed over by themselves', () => {
    const own = changedOver({ ...PAIR, passed: 'moves-1' });
    expect(atLevel(own, 'moves-2').hands).toBe('ton00001');
  });

  it('is read back as it was kept, and nothing else is', () => {
    const passed = { ...changedOver(PAIR), passed: 'moves-1' };
    expect(readPair(pairText(passed))).toEqual(passed);
    for (const raw of [
      null,
      '',
      '{',
      '[]',
      '"first"',
      JSON.stringify({ ...PAIR, partner: 'first' }),
      JSON.stringify({ ...PAIR, used: null }),
      JSON.stringify({ ...PAIR, learner: 3 }),
    ]) {
      expect(readPair(raw)).toBeNull();
    }
    expect(readPair(JSON.stringify({ ...PAIR, hands: 'somebody' }))?.hands).toBe('first');
  });

  it('ends with another learner’s page, with a friend who was removed, and after an hour', () => {
    expect(stillHere(PAIR, TWO, NOW)).toBe(true);
    expect(stillHere(PAIR, { ...TWO, current: 'ton00001' }, NOW)).toBe(false);
    expect(stillHere(PAIR, without(TWO, 'ton00001')!, NOW)).toBe(false);
    expect(stillHere(PAIR, TWO, NOW + PAIR_LASTS_MS - 1)).toBe(true);
    expect(stillHere(PAIR, TWO, NOW + PAIR_LASTS_MS)).toBe(false);
    // A clock put back by a day.
    expect(stillHere(PAIR, TWO, NOW - 24 * PAIR_LASTS_MS)).toBe(false);
  });
});

describe('the friend’s progress after a level passed together', () => {
  const from = {
    progress: withProgram(withProgram(NO_PROGRESS, 'moves-2', program(1)), 'moves-2:b', program(2)),
    ids: ['moves-2', 'moves-2:b'],
  };
  const pass = { level: 'moves-2', stars: 2, blocks: 4, from };

  it('gains a level they had not, with the program of each robot', () => {
    const after = withSharedPass(NO_PROGRESS, pass);
    expect(levelProgress(after, 'moves-2')).toMatchObject({ passed: true, stars: 2, blocks: 4 });
    expect(levelProgress(after, 'moves-2').program).toMatchObject(program(1));
    expect(levelProgress(after, 'moves-2:b')).toMatchObject({ passed: false, program: program(2) });
  });

  it('keeps more stars and fewer blocks of their own', () => {
    const better = withPass(NO_PROGRESS, 'moves-2', 3, 2);
    expect(levelProgress(withSharedPass(better, pass), 'moves-2')).toMatchObject({
      stars: 3,
      blocks: 2,
    });
    const fewer = withPass(NO_PROGRESS, 'moves-2', 2, 3);
    expect(levelProgress(withSharedPass(fewer, pass), 'moves-2').blocks).toBe(3);
  });

  it('gets the better result where theirs was less', () => {
    const less = withPass(NO_PROGRESS, 'moves-2', 1, 9);
    expect(levelProgress(withSharedPass(less, pass), 'moves-2')).toMatchObject({
      stars: 2,
      blocks: 4,
    });
  });

  it('keeps their own program, their reason and every other level', () => {
    const own = withPass(withProgram(NO_PROGRESS, 'moves-2', program(7)), 'moves-1', 3, 1);
    const after = withSharedPass(own, pass);
    expect(levelProgress(after, 'moves-2').program).toMatchObject(program(7));
    expect(after.levels['moves-1']).toBe(own.levels['moves-1']);
  });

  it('gives the program to a friend who only opened the level, robot by robot', () => {
    // As the editor keeps a level that was opened: the start program, here 5 and 6.
    const opened = withProgram(
      withProgram(withPass(NO_PROGRESS, 'moves-2', 1, 9), 'moves-2', program(5)),
      'moves-2:b',
      program(6),
    );
    const both = withSharedPass(opened, { ...pass, opened: ['moves-2', 'moves-2:b'] });
    expect(levelProgress(both, 'moves-2')).toMatchObject({ stars: 2, program: program(1) });
    expect(levelProgress(both, 'moves-2:b').program).toMatchObject(program(2));
    const one = withSharedPass(opened, { ...pass, opened: ['moves-2:b'] });
    expect(levelProgress(one, 'moves-2').program).toMatchObject(program(5));
    expect(levelProgress(one, 'moves-2:b').program).toMatchObject(program(2));
  });

  it('leaves the friend’s Carry on where it was, and gives a new one a place to go on from', () => {
    const inTheMiddle = withPlayed(NO_PROGRESS, 'moves-4');
    expect(nextToDo(withSharedPass(inTheMiddle, pass), IDS)).toBe('moves-4');
    expect(nextToDo(withSharedPass(NO_PROGRESS, pass), IDS)).toBe('moves-3');
    const twice = withSharedPass(withSharedPass(NO_PROGRESS, pass), {
      ...pass,
      level: 'moves-3',
      from: { ...from, ids: [] },
    });
    expect(nextToDo(twice, IDS)).toBe('moves-4');
  });

  it('gains a day’s level too, beside the course, and its program for a week', () => {
    const day = (n: number) => `today-2027-01-0${n}`;
    const passDay = (n: number) => ({
      ...pass,
      level: day(n),
      from: { progress: withProgram(NO_PROGRESS, day(n), program(n)), ids: [day(n)] },
    });
    const first = withSharedPass(withPlayed(NO_PROGRESS, 'moves-1'), passDay(1));
    expect(first.last).toBe('moves-1');
    expect(levelProgress(first, day(1)).program).not.toBeNull();
    const later = withSharedPass(first, passDay(9));
    expect(levelProgress(later, day(1))).toMatchObject({ passed: true, program: null });
    expect(levelProgress(later, day(9)).program).not.toBeNull();
  });

  it('changes nothing when it is counted twice', () => {
    const once = withSharedPass(NO_PROGRESS, pass);
    expect(withSharedPass(once, pass)).toEqual(once);
  });
});
