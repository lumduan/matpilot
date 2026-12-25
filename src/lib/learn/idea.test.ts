import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ALL_LEVELS } from './projects';
import { levelIdea } from './idea';
import type { Level } from './level';

const levels: readonly Level[] = ALL_LEVELS;
const byId = (id: string) => levels.find((level) => level.id === id)!;

describe('levelIdea', () => {
  it('names the idea a level teaches from its solution', () => {
    expect(levelIdea(byId('moves-1'))).toBe('move and turn');
    expect(levelIdea(byId('loops-1'))).toBe('repeat');
    expect(levelIdea(byId('sensors-1'))).toBe('colour sensor');
    expect(levelIdea(byId('sensors-2'))).toBe('if / else');
    expect(levelIdea(byId('sensors-3'))).toBe('repeat until');
    expect(levelIdea(byId('functions-3'))).toBe('my block');
    expect(levelIdea(byId('sure-1'))).toBe('line up');
    expect(levelIdea(byId('sure-2'))).toBe('wall');
    expect(levelIdea(byId('mission-1'))).toBe('claw');
    expect(levelIdea(byId('controller-4'))).toBe('controller');
    // Project 2 (ADR 0033): the front distance sensor, then the speed by the gap.
    expect(levelIdea(byId('parking-1'))).toBe('parking sensor');
    expect(levelIdea(byId('cruise-1'))).toBe('distance sensor');
    expect(levelIdea(byId('cruise-2'))).toBe('speed by the gap');
    expect(levelIdea(byId('cruise-4'))).toBe('speed by the gap');
    // Where am I (unit 17 and project 3): the count, then a landmark that puts it right.
    expect(levelIdea(byId('where-1'))).toBe('where am I');
    expect(levelIdea(byId('where-5'))).toBe('landmark');
    expect(levelIdea(byId('where-6'))).toBe('claw');
    expect(levelIdea(byId('tunnel-1'))).toBe('where am I');
    expect(levelIdea(byId('tunnel-3'))).toBe('landmark');
    // Project 4: the claw carries the shelf; its floor code, put in as a line, puts the count right.
    expect(levelIdea(byId('shelf-1'))).toBe('claw');
    expect(levelIdea(byId('shelf-2'))).toBe('claw');
    expect(levelIdea(byId('shelf-3'))).toBe('landmark');
    // Project 5: robot A waits for, and sends, messages; its rule's "if" is about one.
    expect(levelIdea(byId('crossing-1'))).toBe('messages');
    expect(levelIdea(byId('crossing-2'))).toBe('messages');
    expect(levelIdea(byId('crossing-4'))).toBe('messages');
    // Project 6: the bumper, luck, rows with a block of your own, and luck again.
    expect(levelIdea(byId('vacuum-1'))).toBe('touch sensor');
    expect(levelIdea(byId('vacuum-2'))).toBe('chance');
    expect(levelIdea(byId('vacuum-3'))).toBe('my block');
    expect(levelIdea(byId('vacuum-4'))).toBe('chance');
    // Project 7: each job a block of its own, their order, and the clock.
    expect(levelIdea(byId('minutes-1'))).toBe('my block');
    expect(levelIdea(byId('minutes-2'))).toBe('order of jobs');
    expect(levelIdea(byId('minutes-3'))).toBe('timer');
    expect(levelIdea(byId('minutes-4'))).toBe('order of jobs');
    // Project 8, a trial: an AI's program to read, right or wrong.
    expect(levelIdea(byId('ai-answer-1'))).toBe('read the blocks');
    expect(levelIdea(byId('ai-answer-2'))).toBe('read the blocks');
    // Project 9, on trial: a race's idea is its plan's.
    expect(levelIdea(byId('race-1'))).toBe('at the same time');
    expect(levelIdea(byId('race-2'))).toBe('look or listen');
  });
});

describe('the map’s pictures', () => {
  it('has a picture for every level (scripts/docs-pictures/docs_pictures.py --thumbs-only)', () => {
    const missing = levels
      .map((level) => level.id)
      .filter((id) => !existsSync(join(process.cwd(), 'public', 'learn-thumbs', `${id}.webp`)));
    expect(missing).toEqual([]);
  });
});
