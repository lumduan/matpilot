import * as Blockly from 'blockly/core';
import { beforeAll, describe, expect, it } from 'vitest';
import { blockPortUses } from '../blocks/port-fields';
import type { PortName } from '../blocks/pybricks';
import { loadWorkspace, registerBlocks } from '../blocks/register';
import { UNITS } from './course';
import { COURSE_PORTS } from './course-robot';
import { levelIdea } from './idea';
import { forItsPage, hasProgram, levelTrials, solutionWorkspace, type Level } from './level';
import { projectNumber, type Cards, type LevelCard } from './cards';
import { ALL_LEVELS, PROJECTS as FULL } from './projects';

/**
 * The colour sensors a level's answer looks with, by the ports its blocks name, where a real robot
 * with the left one only would miss something (./real-robot.ts). Robot B's too: its program goes
 * on a robot as well.
 */
function colourNeed(level: Level): LevelCard['colour'] {
  if (!hasProgram(level)) return undefined;
  const ports = new Set<PortName>();
  const partner = level.partner && { ...level, ...level.partner };
  for (const each of partner ? [level, partner] : [level]) {
    const workspace = new Blockly.Workspace();
    loadWorkspace(workspace, solutionWorkspace(each));
    for (const block of workspace.getAllBlocks(false))
      for (const use of blockPortUses(block)) if (use.kind === 'color') ports.add(use.port);
    workspace.dispose();
  }
  if (!ports.has(COURSE_PORTS.rightColour)) return undefined;
  return ports.has(COURSE_PORTS.leftColour) ? 'both' : 'right';
}

const card = (level: Level, number: string): LevelCard => {
  const colour = colourNeed(level);
  return {
    id: level.id,
    title: level.title,
    kind: level.kind,
    number,
    idea: levelIdea(level),
    mats: levelTrials(level).length,
    ...(colour && { colour }),
  };
};

const cardsNow = (): Cards => ({
  units: UNITS.map(({ levels, ...unit }) => ({
    ...unit,
    levels: levels.map((level, at) => card(level, `${unit.number}-${at + 1}`)),
  })),
  projects: FULL.map(({ levels, ...project }) => ({
    ...project,
    levels: levels.map((level, at) => card(level, `${projectNumber(project)}-${at + 1}`)),
  })),
});

describe('the cards of the course and the projects', () => {
  let now: Cards;
  beforeAll(() => {
    registerBlocks();
    now = cardsNow();
  });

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

  it('says which levels need more than the left colour sensor', () => {
    const levels = [...now.units, ...now.projects].flatMap((place) => place.levels);
    const need = (colour: LevelCard['colour']) =>
      levels.filter((level) => level.colour === colour).map((level) => level.number);
    // "between the sensors" and "line up" look with both; the rest needs one, nearly always the left.
    expect(need('both')).toEqual([
      ...['4-1', '4-3', '4-4', '4-5', '4-6', '4-7', '4-8', '4-10', '4-11'],
      ...['9-1', '9-5', '9-8', '9-12', '10-3', '10-8', '12-10'],
    ]);
    expect(need('right')).toEqual(['3-8', '4-2']);
  });

  it('is small: no level’s blocks, hints or solution are in it', () => {
    const text = JSON.stringify(now);
    expect(text).not.toMatch(/"(solution|hints|blocks|program|goals|scene)":[[{]/);
    expect(text.length).toBeLessThan(ALL_LEVELS.length * 250);
  });
});
