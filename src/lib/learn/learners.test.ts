import { describe, expect, it } from 'vitest';
import {
  FIRST_LEARNER,
  MAX_LEARNERS,
  currentLearner,
  faceOf,
  keptName,
  learnersText,
  newLearnerId,
  onlyLearner,
  progressKey,
  readLearners,
  renamed,
  sameName,
  switched,
  withFace,
  withLearner,
  without,
  type Learners,
} from './learners';
import { READY_FACES } from './faces';
import { MAX_NAME_LENGTH, PROGRESS_KEY } from './progress';

describe('learners on one computer (ADR 0031, D4)', () => {
  it('are, before any was added, the one learner there was, with the certificate’s name', () => {
    expect(readLearners(null, 'Ann')).toEqual({
      list: [{ id: FIRST_LEARNER, name: 'Ann' }],
      current: FIRST_LEARNER,
    });
    expect(readLearners(null, '')).toEqual(onlyLearner(''));
    // Their progress stays where it always was: nothing is moved, so nothing is lost.
    expect(progressKey(FIRST_LEARNER)).toBe(PROGRESS_KEY);
    expect(progressKey('k3x9')).toBe(`${PROGRESS_KEY}.k3x9`);
  });

  it('are read back, keeping only what makes sense', () => {
    const two: Learners = {
      list: [
        { id: FIRST_LEARNER, name: 'Ann' },
        { id: 'b0b', name: 'Bo' },
      ],
      current: 'b0b',
    };
    expect(readLearners(learnersText(two), 'ignored')).toEqual(two);
    expect(readLearners('not json', 'Ann')).toEqual(onlyLearner('Ann'));
    expect(readLearners('{"list":[]}', 'Ann')).toEqual(onlyLearner('Ann'));
    const messy = readLearners(
      JSON.stringify({
        list: [
          { id: 'b0b', name: 'Bo' },
          { id: 'b0b', name: 'Bo again' },
          { id: 'NOT OK', name: 'x' },
          { id: '../key', name: 'x' },
          { id: 'c1', name: 7 },
          null,
        ],
        current: 'gone',
      }),
      '',
    );
    expect(messy).toEqual({
      list: [
        { id: 'b0b', name: 'Bo' },
        { id: 'c1', name: '' },
      ],
      current: 'b0b',
    });
  });

  it('are added, renamed, switched and removed, always leaving one', () => {
    let learners = onlyLearner('Ann');
    learners = withLearner(learners, 'Bo', 'b0b');
    expect(currentLearner(learners)).toEqual({ id: 'b0b', name: 'Bo' });
    learners = renamed(learners, 'b0b', 'Bodhi');
    expect(learners.list.map((each) => each.name)).toEqual(['Ann', 'Bodhi']);
    learners = switched(learners, FIRST_LEARNER);
    expect(learners.current).toBe(FIRST_LEARNER);
    expect(switched(learners, 'nobody')).toBe(learners);
    // Removing the one shown shows the one before (or after, for the first).
    expect(without(switched(learners, 'b0b'), 'b0b')).toEqual(onlyLearner('Ann'));
    expect(without(learners, FIRST_LEARNER)).toEqual({
      list: [{ id: 'b0b', name: 'Bodhi' }],
      current: 'b0b',
    });
    expect(without(onlyLearner('Ann'), FIRST_LEARNER)).toBeNull();
    expect(without(learners, 'nobody')).toBe(learners);
  });

  it('have a face: the one they chose, kept with them, or one that stays theirs', () => {
    let learners = withLearner(onlyLearner('Ann'), 'Bo', 'b0b', READY_FACES[4]);
    expect(faceOf(currentLearner(learners))).toEqual(READY_FACES[4]);
    expect(faceOf(learners.list[0]!)).toEqual(READY_FACES[0]);
    learners = withFace(learners, 'b0b', READY_FACES[7]!);
    learners = renamed(learners, 'b0b', 'Bodhi');
    expect(readLearners(learnersText(learners), '')).toEqual(learners);
    expect(faceOf(currentLearner(learners))).toEqual(READY_FACES[7]);
    // One that is no face is left out, and the learner stays.
    const odd = JSON.stringify({ list: [{ id: 'b0b', name: 'Bo', face: { hair: 'x' } }] });
    expect(readLearners(odd, '')).toEqual({ list: [{ id: 'b0b', name: 'Bo' }], current: 'b0b' });
  });

  it('hold at most MAX_LEARNERS, each with an id of their own', () => {
    let learners = onlyLearner('');
    for (let k = 0; k < MAX_LEARNERS + 5; k += 1) {
      learners = withLearner(learners, `L${k}`, newLearnerId(learners.list.map((each) => each.id)));
    }
    expect(learners.list).toHaveLength(MAX_LEARNERS);
    expect(new Set(learners.list.map((each) => each.id)).size).toBe(MAX_LEARNERS);
    expect(withLearner(onlyLearner(''), 'Again', FIRST_LEARNER)).toEqual(onlyLearner(''));
    // A new id is never the first learner's, nor one taken.
    let k = 0;
    expect(newLearnerId(['aaaaaaaa'], () => (k++ < 8 ? 0 : 0.5))).toBe('ssssssss');
  });

  it('keep a name as typed, at most so long, and compare names as a person reads them', () => {
    expect(keptName('a'.repeat(MAX_NAME_LENGTH + 9))).toHaveLength(MAX_NAME_LENGTH);
    expect(keptName('Ann\u0000Lee\n')).toBe('Ann Lee ');
    expect(keptName('น้องมะลิ ')).toBe('น้องมะลิ ');
    expect(sameName(' ann  lee', 'Ann Lee')).toBe(true);
    expect(sameName('', '')).toBe(false);
    expect(sameName('Ann', 'Anne')).toBe(false);
  });
});
