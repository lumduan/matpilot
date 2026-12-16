import { describe, expect, it } from 'vitest';
import { LEVELS, levelById } from './course';
import { levelFileText, parseLevelFile } from './own-file';
import { levelProblems, ownToLevel, playedGoals, versionName } from './own-level';
import { canRemix, remixOf } from './own-remix';
import { PROJECTS } from './projects';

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

  it('keeps every version of the mat, and a predict level’s question (D12, D13)', () => {
    const remixable = LEVELS.filter(canRemix);
    const withVersions = remixable.filter((course) => (course.trials ?? []).length > 0);
    const predicting = remixable.filter((course) => course.kind === 'predict');
    expect(withVersions.length).toBeGreaterThan(5);
    expect(predicting.length).toBeGreaterThan(3);
    for (const course of withVersions) {
      const level = remixOf(course, 'own-remix001', NOW);
      expect(level.trials.length, course.id).toBe(course.trials!.length);
    }
    for (const course of predicting) {
      const level = remixOf(course, 'own-remix001', NOW);
      expect(level.kind, course.id).toBe('predict');
      expect(ownToLevel(level).prediction, course.id).toEqual(course.prediction);
      // The answer is played as a goal, and not kept among the goals as well.
      expect(level.goals, course.id).not.toContainEqual({
        kind: 'robot-in',
        zone: course.prediction!.answer,
      });
      expect(playedGoals(level), course.id).toEqual(course.goals);
    }
    const cards = remixOf(levelById('sensors-2')!, 'own-remix001', NOW);
    expect([0, 1].map((k) => versionName(cards, k))).toEqual(['Blue card', 'Green card']);
    expect(cards.trials[0]!.goals).toEqual([{ kind: 'robot-in', zone: 'green' }]);
    const loop = remixOf(levelById('loops-4')!, 'own-remix001', NOW);
    expect(loop.program).not.toBeNull();
    expect(loop.prediction).toMatchObject({ choices: ['a', 'b', 'c'], answer: 'a' });
  });

  it('is not offered for blocks with inputs (unit 11; D15 has none), nor another robot (unit 12), nor two robots (unit 15)', () => {
    const units = LEVELS.filter((level) => !canRemix(level)).map((level) => level.unit);
    expect(new Set(units)).toEqual(new Set(['inputs', 'parking', 'team']));
    expect(LEVELS.filter((level) => level.unit === 'inputs').every((l) => !canRemix(l))).toBe(true);
    expect(canRemix(levelById('functions-9')!)).toBe(true);
  });

  it('is not offered for a project’s levels (ADR 0033 D5): the maker does not offer their blocks', () => {
    const levels = PROJECTS.flatMap((project) => project.levels);
    expect(levels.length).toBeGreaterThan(0);
    expect(levels.filter(canRemix).map((level) => level.id)).toEqual([]);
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

  it('keeps a hidden zone hidden', () => {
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

describe('making your own version of a level with a recording, blocks of your own or steps', () => {
  it('keeps the driver’s recording, the blocks of your own, and a guide’s steps', () => {
    const drive = levelById('controller-4')!;
    const driven = remixOf(drive, 'own-remix001', NOW);
    expect(driven.controller).toBe(drive.controller);
    expect(driven.blocks).toEqual(expect.arrayContaining(['forever', 'controller-drive']));
    const own = remixOf(levelById('functions-1')!, 'own-remix001', NOW);
    expect(own.functions).toEqual(['go_round']);
    expect(own.kind).toBe('build');
    expect(own.program).not.toBeNull();
    const course = levelById('build-1')!;
    const guide = remixOf(course, 'own-remix001', NOW);
    expect(guide.kind).toBe('guide');
    expect(guide.steps.map((step) => step.text)).toEqual(course.steps!.map((step) => step.text));
    // A link to another site or a file is left out; MatPilot's own pages stay.
    for (const [k, step] of guide.steps.entries()) {
      const href = course.steps![k]!.link?.href ?? null;
      expect(step.link, step.text).toBe(
        href?.startsWith('/') && !href.startsWith('/vendor') ? href : null,
      );
    }
  });
});
