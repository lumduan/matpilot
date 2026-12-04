import { describe, expect, it } from 'vitest';
import {
  levelProgress,
  mergeProgress,
  parseProgressFile,
  passedCount,
  progressFileText,
  readProgress,
  unitResult,
  type Progress,
} from './progress';

/** A program, told apart by its one block's type. */
const prog = (name: string) => ({ blocks: { languageVersion: 0, blocks: [{ type: name }] } });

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
    expect(parseProgressFile(text)).toEqual({ ok: true, progress: mine });
  });

  it('refuses other files', () => {
    expect(parseProgressFile('nope').ok).toBe(false);
    expect(parseProgressFile('{"format":"matpilot-blocks","version":3}').ok).toBe(false);
    expect(
      parseProgressFile('{"format":"matpilot-learn-progress","version":2,"levels":{}}'),
    ).toEqual({
      ok: false,
      message:
        'This file was saved by a newer MatPilot. Reload the page to update, then try again.',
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
