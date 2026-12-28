import { describe, expect, it } from 'vitest';
import { UNITS } from './course';
import { levelIdea } from './idea';
import { forItsPage, levelTrials, type Level } from './level';
import { projectNumber, type Cards, type LevelCard } from './cards';
import { ALL_LEVELS, PROJECTS as FULL } from './projects';

const card = (level: Level, number: string): LevelCard => ({
  id: level.id,
  title: level.title,
  kind: level.kind,
  number,
  idea: levelIdea(level),
  mats: levelTrials(level).length,
});

const now: Cards = {
  units: UNITS.map(({ levels, ...unit }) => ({
    ...unit,
    levels: levels.map((level, at) => card(level, `${unit.number}-${at + 1}`)),
  })),
  projects: FULL.map(({ levels, ...project }) => ({
    ...project,
    levels: levels.map((level, at) => card(level, `${projectNumber(project)}-${at + 1}`)),
  })),
};

describe('the cards of the course and the projects', () => {
  // Changed on purpose? Run this file with -u: ./cards.json is written again.
  it('is what the course and the projects are now', async () => {
    await expect(`${JSON.stringify(now, null, 2)}\n`).toMatchFileSnapshot('./cards.json');
  });

  it('gives a level’s page all it needs, without the programs only the tests run', () => {
    const blank = { blind: undefined, naive: undefined, naiveDefines: undefined };
    for (const level of ALL_LEVELS) {
      const { partner } = level;
      expect(forItsPage(level)).toEqual({
        ...level,
        ...blank,
        ...(partner && { partner: { ...partner, ...blank } }),
      });
    }
    expect(ALL_LEVELS.some((level) => level.blind) && ALL_LEVELS.some((level) => level.naive)).toBe(
      true,
    );
  });

  it('is small: no level’s blocks, hints or solution are in it', () => {
    const text = JSON.stringify(now);
    expect(text).not.toMatch(/"(solution|hints|blocks|program|goals|scene)":[[{]/);
    expect(text.length).toBeLessThan(ALL_LEVELS.length * 250);
  });
});
