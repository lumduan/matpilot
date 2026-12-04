import { describe, expect, it } from 'vitest';
import { LEVELS, levelById } from './course';
import { levelFileText, parseLevelFile } from './own-file';
import { levelProblems } from './own-level';
import { canRemix, remixOf } from './own-remix';

const NOW = '2026-12-04T10:00:00.000Z';

describe('making your own version of a course level', () => {
  it('gives a level the file check accepts, for every level with blocks', () => {
    const remixable = LEVELS.filter(canRemix);
    expect(remixable.length).toBeGreaterThan(60);
    const problems: Record<string, string[]> = {};
    for (const course of remixable) {
      const level = remixOf(course, 'own-remix001', NOW);
      const read = parseLevelFile(levelFileText(level, NOW));
      expect(read.ok ? null : read.message, course.id).toBeNull();
      const found = levelProblems(level);
      if (found.length > 0) problems[course.id] = found;
    }
    // Every copy can be tried at once.
    expect(problems).toEqual({});
  });

  it('copies the mat, the start, the goals, the blocks, the words and a Fix the bug program', () => {
    const course = levelById('moves-6')!;
    const level = remixOf(course, 'own-remix001', NOW);
    expect(level.title).toBe('Wrong turn (my version)');
    expect(level.kind).toBe('fix');
    expect(level.scene.zones.map((zone) => zone.id)).toEqual(
      course.scene.zones.map((zone) => zone.id),
    );
    expect(level.start).toEqual(course.start);
    expect(level.goals).toEqual(course.goals);
    expect(level.blocks).toEqual(['move', 'turn']);
    expect(level.program).not.toBeNull();
    expect(level.solution).toBeNull();
    expect(level.hints).toEqual(course.hints);
  });

  it('leaves out guides and controller levels, and keeps a hidden zone hidden', () => {
    expect(canRemix(levelById('build-1')!)).toBe(false);
    expect(canRemix(levelById('controller-1')!)).toBe(false);
    const withHidden = LEVELS.find(
      (each) => canRemix(each) && each.scene.zones.some((zone) => zone.hidden),
    )!;
    const level = remixOf(withHidden, 'own-remix001', NOW);
    expect(level.scene.zones.filter((zone) => zone.hidden).map((zone) => zone.id)).toEqual(
      withHidden.scene.zones.filter((zone) => zone.hidden).map((zone) => zone.id),
    );
    expect(level.goals).toEqual(withHidden.goals);
  });
});
