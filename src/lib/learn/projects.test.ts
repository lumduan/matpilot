import { describe, expect, it } from 'vitest';
import { inAProject, nextInPlace, placeNumber, placeOf, projectById, projectHref } from './cards';
import { LEVELS, UNITS, levelById } from './course';
import { COURSE_ROBOTS } from './course-robot';
import { ALL_LEVELS, PROJECTS, RESERVED_LEVEL_IDS, findLevel } from './projects';

describe('Projects in Learn (ADR 0033)', () => {
  it('names every level once, the course’s and the projects’, never as a page beside them (D2)', () => {
    const ids = ALL_LEVELS.map((level) => level.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.filter((id) => RESERVED_LEVEL_IDS.includes(id))).toEqual([]);
    expect(RESERVED_LEVEL_IDS).toEqual(['make', 'play', 'projects', 'today', 'draw']);
  });

  it('keeps the course as it is: its levels are LEVELS, and no project’s is (D4)', () => {
    const projectLevels = PROJECTS.flatMap((project) => project.levels);
    expect(ALL_LEVELS).toEqual([...LEVELS, ...projectLevels]);
    expect(LEVELS.filter((level) => projectLevels.includes(level))).toEqual([]);
    expect(LEVELS).toEqual(UNITS.flatMap((unit) => unit.levels));
  });

  it('lists a project only with its levels, numbered in order, at a lasting address (D2, D9)', () => {
    expect(PROJECTS.length).toBeGreaterThan(0);
    expect(PROJECTS.map((project) => project.number)).toEqual(PROJECTS.map((_, at) => at + 1));
    const ids = PROJECTS.map((project) => project.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const project of PROJECTS) {
      expect(project.levels.length, project.id).toBeGreaterThan(0);
      expect(project.id).toMatch(/^[a-z]+(-[a-z]+)*$/);
      expect(projectHref(project)).toBe(`/learn/projects/${project.id}`);
      // A project's id is not a unit's, nor a level's: a level's `unit` names one or the other.
      expect(UNITS.map((unit) => unit.id)).not.toContain(project.id);
      expect(findLevel(project.id)).toBeNull();
      for (const level of project.levels) expect(level.unit, level.id).toBe(project.id);
      // It goes with a video (D1) and ends with a guide for the real robot (D7), unless it is a
      // trial of a new kind of level; it uses one of the course's robots (D6).
      expect(project.video === undefined, project.id).toBe(project.trial === true);
      if (!project.trial) expect(project.levels.at(-1)!.kind, project.id).toBe('guide');
      for (const level of project.levels) {
        expect(Object.keys(COURSE_ROBOTS), level.id).toContain(level.robot ?? 'claw');
      }
    }
  });

  it('gives each level its place: a unit and "4-2", or a project and "P1-2" (D3)', () => {
    const moves = levelById('moves-2')!;
    expect(placeOf(moves)).toMatchObject({ kind: 'unit', unit: { id: 'moves' } });
    expect(placeNumber(moves)).toBe('1-2');
    const lane = findLevel('lane-2')!;
    expect(placeOf(lane)).toMatchObject({ kind: 'project', project: { id: 'lane-keeping' } });
    expect(placeNumber(lane)).toBe('P1-2');
    expect(inAProject(lane)).toBe(true);
    expect(inAProject(moves)).toBe(false);
    // A made level (ADR 0023) is in neither.
    expect(placeOf({ ...moves, id: 'own-abc123' })).toBeNull();
    expect(placeNumber({ ...moves, id: 'own-abc123' })).toBeNull();
    expect(projectById('lane-keeping')?.title).toBe('Staying in the lane');
    expect(projectById('nothing')).toBeNull();
  });

  it('has its trials after the video series, so that no episode’s number moves', () => {
    const trials = PROJECTS.filter((project) => project.trial === true);
    expect(PROJECTS.slice(-trials.length)).toEqual(trials);
    expect(trials.map((project) => project.id)).toEqual([
      'ai-wrote-this',
      'two-plans',
      'too-hot-too-cold',
    ]);
    expect(placeNumber(findLevel('ai-answer-2')!)).toBe('P8-2');
    expect(placeNumber(findLevel('ai-answer-8')!)).toBe('P8-8');
    // The races (ADR 0040) after the judge levels, whose numbers stay too.
    expect(placeNumber(findLevel('race-1')!)).toBe('P9-1');
    expect(placeNumber(findLevel('race-6')!)).toBe('P9-6');
    // Then the shower, whose video is not out.
    expect(placeNumber(findLevel('shower-1')!)).toBe('P10-1');
  });

  it('goes on to the next level in the same place, never from the course into a project', () => {
    expect(nextInPlace(levelById('moves-11')!)?.id).toBe('loops-1');
    expect(nextInPlace(LEVELS.at(-1)!)).toBeNull();
    expect(nextInPlace(findLevel('lane-1')!)?.id).toBe('lane-2');
    expect(nextInPlace(findLevel('lane-5')!)).toBeNull();
  });
});
