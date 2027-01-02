import { describe, expect, it } from 'vitest';
import { LEVELS, OPTIONAL_LEVELS, UNITS, levelById, levelNumber } from './course';
import { colourIs, followBetweenUntil, moveUntil } from './blocks';
import { keptProgram, swapColourPorts } from './old-ports';
import { programWorkspace } from './program';
import {
  certificateLevels,
  certificateResult,
  MAX_REASON_LENGTH,
  NO_PROGRESS,
  PROGRESS_FILE_NAME,
  levelProgress,
  mergeProgress,
  nextToDo,
  parseProgressFile,
  passedCount,
  progressFileName,
  progressFileText,
  projectNextToDo,
  readProgress,
  unitResult,
  withJudged,
  withPass,
  withPlayed,
  withProgram,
  withReason,
  withWatch,
  type Progress,
} from './progress';

const PASSED = { passed: true, stars: 3, blocks: 1, program: null };

/** A kept program, told apart by its one block's type. */
const prog = (name: string) =>
  keptProgram({ blocks: { languageVersion: 0, blocks: [{ type: name }] } });

describe('a progress file', () => {
  const mine: Progress = {
    levels: {
      'moves-1': { passed: true, stars: 2, blocks: 5, program: prog('mine-1') },
      'moves-2': { passed: false, stars: 0, blocks: null, program: prog('mine-2') },
      'loops-1': { passed: true, stars: 3, blocks: 3, program: null },
    },
  };
  const theirs: Progress = {
    levels: {
      'moves-1': { passed: true, stars: 3, blocks: 4, program: prog('theirs-1') },
      'moves-2': { passed: true, stars: 1, blocks: 9, program: prog('theirs-2') },
      'loops-1': { passed: true, stars: 3, blocks: 2, program: prog('theirs-3') },
      'sensors-1': { passed: true, stars: 3, blocks: 1, program: null },
    },
  };

  it('reads back what it saved', () => {
    const text = progressFileText(mine, '2026-12-04T00:00:00Z');
    expect(parseProgressFile(text)).toEqual({ ok: true, progress: mine, learner: '' });
  });

  it('changes the programs of a version 1 file over to the course robot’s ports of now', () => {
    // From before 2026-12-23: the left colour sensor on C, the right one on D (./old-ports.ts).
    const now = programWorkspace([moveUntil('RED'), followBetweenUntil(), colourIs('BLUE', 'C')]);
    const file = (version: number, program: unknown) =>
      JSON.stringify({
        format: 'matpilot-learn-progress',
        version,
        levels: { 'sensors-1': { passed: true, stars: 3, blocks: 1, program } },
      });
    const before = parseProgressFile(file(1, swapColourPorts(now)));
    expect(before.ok && before.progress.levels['sensors-1']!.program).toEqual(keptProgram(now));
    // One kept since stays as it is, however often it is saved and read.
    const kept = withProgram(NO_PROGRESS, 'sensors-1', now);
    expect(readProgress(JSON.parse(JSON.stringify(kept)))).toEqual(kept);
    const again = parseProgressFile(progressFileText(kept, '2026-12-23T00:00:00Z'));
    expect(again.ok && again.progress).toEqual(kept);
  });

  it('refuses other files', () => {
    expect(parseProgressFile('nope').ok).toBe(false);
    expect(parseProgressFile('{"format":"matpilot-blocks","version":3}').ok).toBe(false);
    expect(
      parseProgressFile('{"format":"matpilot-learn-progress","version":3,"levels":{}}'),
    ).toEqual({
      ok: false,
      said: { key: 'learn.progressFile.newer' },
    });
  });

  it('merges without losing anything: the best stars, the fewer blocks, this browser’s program', () => {
    const merged = mergeProgress(mine, theirs);
    expect(merged.levels['moves-1']).toEqual({
      passed: true,
      stars: 3,
      blocks: 4,
      program: prog('mine-1'),
    });
    expect(merged.levels['moves-2']).toEqual({
      passed: true,
      stars: 1,
      blocks: 9,
      program: prog('mine-2'),
    });
    expect(merged.levels['loops-1']).toEqual({
      passed: true,
      stars: 3,
      blocks: 2,
      program: prog('theirs-3'),
    });
    expect(merged.levels['sensors-1']).toEqual(theirs.levels['sensors-1']);
    expect(passedCount(merged)).toBe(4);
    // Merging is the same either way round for the stars.
    expect(mergeProgress(theirs, mine).levels['moves-1']!.stars).toBe(3);
  });
});

describe('a unit’s results', () => {
  it('counts the passed levels and their stars, and is done when every level is passed', () => {
    const progress: Progress = {
      levels: {
        a: { passed: true, stars: 3, blocks: 1, program: null },
        b: { passed: true, stars: 2, blocks: 4, program: null },
        c: { passed: false, stars: 0, blocks: null, program: null },
      },
    };
    expect(unitResult(progress, ['a', 'b', 'c'])).toEqual({
      passed: 2,
      levels: 3,
      stars: 5,
      most: 9,
      done: false,
    });
    expect(unitResult(progress, ['a', 'b']).done).toBe(true);
    expect(unitResult(progress, []).done).toBe(false);
  });
});

describe('progress for a level called what every object has', () => {
  it('is never read from the object itself, and a file cannot add it', () => {
    const read = readProgress({
      levels: {
        constructor: { passed: true, stars: 3, blocks: 1, program: null },
        ['__proto__']: { passed: true, stars: 3, blocks: 1, program: null },
        'moves-1': { passed: true, stars: 3, blocks: 4, program: null },
      },
    });
    expect(Object.keys(read.levels)).toEqual(['moves-1']);
    expect(Object.getPrototypeOf(read.levels)).toBe(Object.prototype);
    expect(levelProgress(read, 'constructor').passed).toBe(false);
    expect(levelProgress(mergeProgress(read, read), 'toString').stars).toBe(0);
  });
});

describe('where Start and Carry on go (ADR 0031, D1)', () => {
  const ids = ['build-1', 'build-2', 'moves-1', 'moves-2', 'moves-3', 'loops-1'];
  const optional = new Set(['build-1', 'build-2']);
  const pass = (progress: Progress, ...done: string[]) =>
    done.reduce((was, id) => withPass(was, id, 3, 1), progress);

  it('starts at level 1-1, not at the real-robot unit, with nothing played', () => {
    expect(nextToDo(NO_PROGRESS, ids, optional)).toBe('moves-1');
    // Progress from before the level last played was kept: the first level not passed.
    expect(nextToDo(readProgress({ levels: { 'moves-1': PASSED } }), ids, optional)).toBe(
      'moves-2',
    );
  });

  it('carries on after the level last played, never back to unit 0', () => {
    // Level 1-1 passed: 1-2, not build-1 (the review's U2).
    expect(nextToDo(pass(NO_PROGRESS, 'moves-1'), ids, optional)).toBe('moves-2');
    // A whole unit passed, in any order: the level after the last one played.
    const unit = pass(NO_PROGRESS, 'moves-1', 'moves-3', 'moves-2');
    expect(nextToDo(unit, ids, optional)).toBe('loops-1');
  });

  it('goes back to the level last played while it is not passed', () => {
    const tried = withPlayed(pass(NO_PROGRESS, 'moves-1'), 'moves-3');
    expect(tried.last).toBe('moves-3');
    expect(nextToDo(tried, ids, optional)).toBe('moves-3');
  });

  it('skips levels passed after it, and comes round to the first not passed', () => {
    const skipped = pass(NO_PROGRESS, 'moves-1', 'loops-1', 'moves-3');
    expect(nextToDo(skipped, ids, optional)).toBe('moves-2');
  });

  it('goes through unit 0 for a child building the robot, then on to unit 1', () => {
    expect(nextToDo(pass(NO_PROGRESS, 'build-1'), ids, optional)).toBe('build-2');
    expect(nextToDo(pass(NO_PROGRESS, 'build-1', 'build-2'), ids, optional)).toBe('moves-1');
  });

  it('holds nobody at a level for the real robot inside a unit', () => {
    const robot = new Set(['moves-3']);
    // It comes up in its turn, once.
    const before = pass(NO_PROGRESS, 'moves-1', 'moves-2');
    expect(nextToDo(before, ids, optional, robot)).toBe('moves-3');
    // Opened and left: on to the next unit, not back to it at every visit.
    const seen = withPlayed(before, 'moves-3');
    expect(nextToDo(seen, ids, optional, robot)).toBe('loops-1');
    expect(nextToDo(seen, ids, optional)).toBe('moves-3');
    // All the others passed: it is what is left.
    expect(nextToDo(pass(seen, 'loops-1'), ids, optional, robot)).toBe('moves-3');
    expect(
      projectNextToDo(withPlayed(before, 'moves-3'), ['moves-1', 'moves-3', 'loops-1'], robot).next,
    ).toBe('loops-1');
  });

  it('has nowhere to go when every level is passed, unit 0 aside', () => {
    const all = pass(NO_PROGRESS, 'moves-1', 'moves-2', 'moves-3', 'loops-1');
    expect(nextToDo(all, ids, optional)).toBeNull();
  });

  it('ignores a level played that is not in the course (a made level)', () => {
    const made = withPlayed(pass(NO_PROGRESS, 'moves-1'), 'own-abcd1234');
    expect(nextToDo(made, ids, optional)).toBe('moves-2');
  });

  it('marks unit 0 optional on the real course, so Start opens level 1-1', () => {
    const course = LEVELS.map((level) => level.id);
    const first = nextToDo(NO_PROGRESS, course, OPTIONAL_LEVELS)!;
    expect(UNITS.filter((unit) => unit.optional).map((unit) => unit.number)).toEqual([0]);
    expect(levelNumber(levelById(first)!)).toBe('1-1');
    // After level 1-1, level 1-2.
    expect(
      levelNumber(levelById(nextToDo(pass(NO_PROGRESS, first), course, OPTIONAL_LEVELS)!)!),
    ).toBe('1-2');
  });
});

describe('a project’s own Start and Carry on (ADR 0033 D4)', () => {
  const lane = ['lane-1', 'lane-2', 'lane-3'];
  const pass = (progress: Progress, ...done: string[]) =>
    done.reduce((was, id) => withPass(was, id, 3, 1), progress);

  it('starts at its first level, and says Start until one of its levels is played', () => {
    expect(projectNextToDo(NO_PROGRESS, lane)).toEqual({ next: 'lane-1', begun: false });
    // The course played says nothing of the project.
    const course = withPlayed(pass(NO_PROGRESS, 'moves-1'), 'moves-2');
    expect(projectNextToDo(course, lane)).toEqual({ next: 'lane-1', begun: false });
  });

  it('carries on in the project as the course does', () => {
    expect(projectNextToDo(withPlayed(NO_PROGRESS, 'lane-2'), lane)).toEqual({
      next: 'lane-2',
      begun: true,
    });
    expect(projectNextToDo(pass(NO_PROGRESS, 'lane-1'), lane)).toEqual({
      next: 'lane-2',
      begun: true,
    });
    expect(projectNextToDo(pass(NO_PROGRESS, ...lane), lane)).toEqual({ next: null, begun: true });
  });

  it('keeps the course’s Carry on where it was: a project’s level is not the course’s', () => {
    const course = LEVELS.map((level) => level.id);
    const played = withPlayed(pass(NO_PROGRESS, 'moves-1'), 'lane-2');
    expect(nextToDo(played, course, OPTIONAL_LEVELS)).toBe('moves-2');
  });
});

describe('the level last played', () => {
  it('is kept, read back, and survives a merge and the progress file', () => {
    const played = withPlayed(NO_PROGRESS, 'moves-2');
    expect(withPlayed(played, 'moves-2')).toBe(played);
    expect(readProgress(JSON.parse(JSON.stringify(played)))).toEqual(played);
    // Nonsense is dropped.
    expect(readProgress({ levels: {}, last: 7 }).last).toBeUndefined();
    expect(readProgress({ levels: {}, last: 'constructor' }).last).toBeUndefined();
    // A merge keeps this browser's, else the file's.
    expect(mergeProgress(played, withPlayed(NO_PROGRESS, 'loops-1')).last).toBe('moves-2');
    expect(mergeProgress(NO_PROGRESS, played).last).toBe('moves-2');
    expect(mergeProgress(NO_PROGRESS, NO_PROGRESS)).toEqual(NO_PROGRESS);
    const text = progressFileText(played, '2026-12-15T00:00:00Z');
    expect(parseProgressFile(text)).toEqual({ ok: true, progress: played, learner: '' });
  });
});

describe('a learner’s progress file (ADR 0031, D4)', () => {
  it('names the learner, in the file and its name', () => {
    const text = progressFileText(NO_PROGRESS, '2026-12-15T00:00:00Z', '  น้องมะลิ ');
    expect(JSON.parse(text)).toMatchObject({ learner: 'น้องมะลิ', version: 2 });
    expect(parseProgressFile(text)).toMatchObject({ ok: true, learner: 'น้องมะลิ' });
    expect(progressFileName('น้องมะลิ')).toBe('matpilot-learn-progress-น้องมะลิ.json');
    expect(progressFileName('Ann/Ben: "1"')).toBe('matpilot-learn-progress-Ann Ben 1.json');
    // No name: the name the file always had, and nothing in it.
    expect(progressFileName('  ')).toBe(PROGRESS_FILE_NAME);
    expect(JSON.parse(progressFileText(NO_PROGRESS, 'x'))).not.toHaveProperty('learner');
  });
});

describe('what the learner said of an AI’s answer (./ai-answer.ts)', () => {
  const judged = withJudged(NO_PROGRESS, 'ai-answer-1', 'no');

  it('is kept with the level, and read back; anything else is dropped', () => {
    expect(levelProgress(judged, 'ai-answer-1')).toMatchObject({ judged: 'no', passed: false });
    expect(levelProgress(judged, 'ai-answer-2').judged).toBeUndefined();
    expect(withJudged(judged, 'ai-answer-1', 'no')).toBe(judged);
    expect(readProgress(JSON.parse(JSON.stringify(judged)))).toEqual(judged);
    const odd = readProgress({ levels: { 'ai-answer-1': { passed: false, judged: 'maybe' } } });
    expect(levelProgress(odd, 'ai-answer-1').judged).toBeUndefined();
  });

  it('stays through a pass and in a progress file, and this browser’s wins over a file’s', () => {
    const passed = withPass(judged, 'ai-answer-1', 3, 5);
    expect(levelProgress(passed, 'ai-answer-1').judged).toBe('no');
    const file = parseProgressFile(progressFileText(passed, '2026-12-24T00:00:00Z'));
    expect(file.ok && levelProgress(file.progress, 'ai-answer-1').judged).toBe('no');
    const other = withJudged(withJudged(NO_PROGRESS, 'ai-answer-1', 'yes'), 'ai-answer-2', 'yes');
    const merged = mergeProgress(judged, other);
    expect(levelProgress(merged, 'ai-answer-1').judged).toBe('no');
    expect(levelProgress(merged, 'ai-answer-2').judged).toBe('yes');
  });
});

describe('Watch how to pass on a level (./watch.ts)', () => {
  it('is kept per level, read back, and only as shown or put away', () => {
    const opened = withWatch(NO_PROGRESS, 'moves-10', 'open');
    expect(levelProgress(opened, 'moves-10').watch).toBe('open');
    expect(levelProgress(opened, 'moves-5').watch).toBeUndefined();
    expect(withWatch(opened, 'moves-10', 'open')).toBe(opened);
    const closed = withWatch(opened, 'moves-10', 'closed');
    expect(levelProgress(closed, 'moves-10').watch).toBe('closed');
    expect(readProgress(JSON.parse(JSON.stringify(closed)))).toEqual(closed);
    const odd = readProgress({ levels: { 'moves-10': { passed: false, watch: 'yes' } } });
    expect(levelProgress(odd, 'moves-10').watch).toBeUndefined();
  });

  it('keeps the stars and the program beside it', () => {
    const passed = withPass(NO_PROGRESS, 'moves-10', 3, 8);
    const opened = withWatch(passed, 'moves-10', 'open');
    expect(levelProgress(opened, 'moves-10')).toEqual({
      ...levelProgress(passed, 'moves-10'),
      watch: 'open',
    });
  });

  it('survives a merge and the progress file: this browser’s first, else the file’s', () => {
    const here = withWatch(NO_PROGRESS, 'moves-10', 'closed');
    const file = withWatch(withWatch(NO_PROGRESS, 'moves-10', 'open'), 'claw-3', 'open');
    const merged = mergeProgress(here, file);
    expect(levelProgress(merged, 'moves-10').watch).toBe('closed');
    expect(levelProgress(merged, 'claw-3').watch).toBe('open');
    const read = parseProgressFile(progressFileText(merged, '2026-12-17T00:00:00Z'));
    expect(read.ok && levelProgress(read.progress, 'moves-10').watch).toBe('closed');
  });
});

describe('why the program works, in the learner’s own words (ADR 0039)', () => {
  const told = withReason(
    withPass(NO_PROGRESS, 'moves-3', 3, 2),
    'moves-3',
    'It turns left first.',
  );

  it('is kept with the level beside its stars, read back, and taken away when emptied', () => {
    expect(levelProgress(told, 'moves-3')).toMatchObject({
      passed: true,
      stars: 3,
      reason: 'It turns left first.',
    });
    expect(withReason(told, 'moves-3', 'It turns left first.')).toBe(told);
    expect(readProgress(JSON.parse(JSON.stringify(told)))).toEqual(told);
    expect(levelProgress(withReason(told, 'moves-3', ''), 'moves-3')).not.toHaveProperty('reason');
    expect(withReason(NO_PROGRESS, 'moves-3', '')).toBe(NO_PROGRESS);
    const odd = readProgress({ levels: { 'moves-3': { passed: true, reason: { a: 1 } } } });
    expect(levelProgress(odd, 'moves-3')).not.toHaveProperty('reason');
  });

  it('has a longest length, typed or from a file', () => {
    const long = 'because '.repeat(100);
    expect(levelProgress(withReason(told, 'moves-3', long), 'moves-3').reason).toHaveLength(
      MAX_REASON_LENGTH,
    );
    const file = readProgress({ levels: { 'moves-3': { passed: true, reason: long } } });
    expect(levelProgress(file, 'moves-3').reason).toHaveLength(MAX_REASON_LENGTH);
  });

  it('survives a pass, a merge and the progress file: this browser’s first, else the file’s', () => {
    expect(levelProgress(withPass(told, 'moves-3', 3, 2), 'moves-3').reason).toBeDefined();
    const theirs = withReason(withReason(NO_PROGRESS, 'moves-3', 'x'), 'moves-5', 'y');
    const merged = mergeProgress(told, theirs);
    expect(levelProgress(merged, 'moves-3').reason).toBe('It turns left first.');
    expect(levelProgress(merged, 'moves-5').reason).toBe('y');
    const read = parseProgressFile(progressFileText(merged, '2026-12-24T00:00:00Z'));
    expect(read.ok && levelProgress(read.progress, 'moves-3').reason).toBe('It turns left first.');
  });
});

describe('a certificate without the real robot', () => {
  const unit = [
    { id: 'moves-1', kind: 'build' },
    { id: 'moves-2', kind: 'challenge' },
    { id: 'moves-3', kind: 'guide' },
  ];
  const passed = (...ids: string[]) =>
    ids.reduce((all, id) => withPass(all, id, 3, 2), NO_PROGRESS);

  it('takes every level on the screen, and none of the real robot', () => {
    expect(certificateResult(passed('moves-1'), unit).done).toBe(false);
    expect(certificateResult(passed('moves-1', 'moves-3'), unit).done).toBe(false);
    const screen = certificateResult(passed('moves-1', 'moves-2'), unit);
    expect(screen).toMatchObject({ done: true, levels: 2, stars: 6, most: 6 });
  });

  it('shows the real run too, once it is done', () => {
    const all = passed('moves-1', 'moves-2', 'moves-3');
    expect(certificateResult(all, unit)).toMatchObject({ done: true, levels: 3, most: 9 });
    expect(certificateLevels(all, unit)).toHaveLength(3);
  });

  it('takes them all in the unit that builds the robot', () => {
    const build = [
      { id: 'build-1', kind: 'guide' },
      { id: 'build-2', kind: 'guide' },
    ];
    expect(certificateResult(NO_PROGRESS, build).done).toBe(false);
    expect(certificateResult(passed('build-1'), build).done).toBe(false);
    expect(certificateResult(passed('build-1', 'build-2'), build).done).toBe(true);
  });
});
