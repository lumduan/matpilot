/**
 * The paper games' twins on the screen (ADR 0053): each program of cards, its squares made into
 * millimetres, is built from the blocks its Learn level offers, runs there in the simulation and
 * passes, so what worked on paper works on the screen. In game 2 the wrong program fails there too.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as Blockly from 'blockly/core';
import { loadMicroPython } from '@micropython/micropython-webassembly-pyscript';
import { beforeAll, describe, expect, it } from 'vitest';
import { generateTabs } from '../blocks/generator';
import { loadWorkspace, registerBlocks } from '../blocks/register';
import { MAIN_TAB_ID, linkTab, type ProgramTab } from '../blocks/tabs';
import { movingGeometry } from '../ldraw/moving';
import { realBoxTable } from '../ldraw/test-models';
import { colourIs, ifElse, move, repeat, turn } from '../learn/blocks';
import { LEVELS as LEVEL_CARDS } from '../learn/cards';
import { checkRun, combineRuns, type TrialRun } from '../learn/check';
import { LEVELS } from '../learn/course';
import { COURSE_MOVING, COURSE_ROBOTS, readCourseRobot } from '../learn/course-robot';
import { levelTrials, type Level } from '../learn/level';
import { programShape, programWorkspace, type BlockState } from '../learn/program';
import { levelSimInput } from '../learn/run-input';
import { scenePixels } from '../learn/scene';
import { footprint } from '../robots/shape';
import { loadRapier } from '../sim/expect-runs';
import { runProgram, type LoadMicroPython } from '../sim/runner';
import type { PaperCard } from './cards';
import { GAMES, GAME_IDS } from './games';

const table = realBoxTable();
const { file } = COURSE_ROBOTS.claw;
const read = readCourseRobot(
  readFileSync(join(process.cwd(), 'src/lib/ldraw/fixtures', file), 'utf8'),
  table,
  'claw',
)!;
const geometry = movingGeometry(read.model, read.found.frame, table, COURSE_MOVING);
const parts = { moving: geometry.parts, body: geometry.body };

beforeAll(() => registerBlocks());

/** The cards as the blocks they look like: a square is `squareMm` long on the level's mat. */
const blocks = (cards: readonly PaperCard[], squareMm: number): BlockState[] =>
  cards.map((card) => {
    switch (card.kind) {
      case 'move':
        return move(card.squares * squareMm);
      case 'turn':
        return turn(card.way === 'right' ? 90 : -90);
      case 'repeat':
        return repeat(card.times!, blocks(card.body, squareMm));
      case 'if':
        return ifElse(
          colourIs(card.colour.toUpperCase()),
          blocks(card.yes, squareMm),
          blocks(card.no, squareMm),
        );
      default:
        throw new Error(`No game uses the card ${card.kind}.`);
    }
  });

async function passes(level: Level, program: readonly BlockState[]) {
  const state = programWorkspace(program, [], []);
  const workspace = new Blockly.Workspace();
  const tabs: ProgramTab[] = [{ id: MAIN_TAB_ID, name: 'main', workspace }];
  linkTab(workspace, () => tabs, null);
  loadWorkspace(workspace, state);
  const generated = generateTabs(tabs, { robot: read.robot });
  workspace.dispose();
  expect(generated.problems).toEqual([]);
  const shape = programShape(state);
  const runs: TrialRun[] = [];
  for (const trial of levelTrials(level)) {
    const input = levelSimInput(
      level,
      read.robot,
      generated.files,
      scenePixels(trial.scene),
      parts,
      trial,
    );
    const result = await runProgram(loadMicroPython as unknown as LoadMicroPython, input, {
      loadRapier,
    });
    const verdict = checkRun(level, result, shape, footprint(read.robot), trial);
    runs.push({ trial, result, verdict });
  }
  return combineRuns(level, runs).passed;
}

describe.each(GAME_IDS.flatMap((id) => GAMES[id].puzzles.map((puzzle) => ({ id, ...puzzle }))))(
  'game $id and level $twin.id',
  ({ id, given, answer, twin }) => {
    const level = LEVELS.find((one) => one.id === twin.id)!;

    it('is the level the page names', () => {
      expect(level).toBeDefined();
      expect(LEVEL_CARDS.find((card) => card.id === twin.id)?.number).toBe(twin.number);
    });

    it('is passed by the same program', async () => {
      expect(await passes(level, blocks(answer, twin.squareMm))).toBe(true);
      if (id === 'mistake') {
        expect(await passes(level, blocks(given!, twin.squareMm))).toBe(false);
      }
    });
  },
);
