/**
 * Every Learn level (ADR 0022) is solvable with its own blocks: its solution, made into Python by
 * the Blocks page's generator, runs on the level's mat with the course robot (MicroPython in
 * Node) and passes every goal, in no more blocks than the level's best. A level's starting
 * program (a fix level's mistake) does not pass, and a "predict" level's answer is where the
 * robot really stops.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as Blockly from 'blockly/core';
import { loadMicroPython } from '@micropython/micropython-webassembly-pyscript';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { generateTabs } from '../blocks/generator';
import { loadWorkspace, registerBlocks } from '../blocks/register';
import { MAIN_TAB_ID, linkTab, type ProgramTab } from '../blocks/tabs';
import { readLdraw } from '../ldraw/model';
import { movingGeometry } from '../ldraw/moving';
import { robotFromModel } from '../ldraw/robot-from-model';
import { realBoxTable } from '../ldraw/test-models';
import { footprint } from '../robots/shape';
import { loadRapier } from '../sim/expect-runs';
import { runProgram, type LoadMicroPython, type SimResult } from '../sim/runner';
import { checkRun } from './check';
import { COURSE_MOVING, COURSE_ROBOT_FILE, courseRobot } from './course-robot';
import { LEVELS, UNITS } from './course';
import type { Level } from './level';
import { programShape, programWorkspace, type BlockState } from './program';
import { levelSimInput } from './run-input';
import { scenePixels, zoneAt } from './scene';

const text = readFileSync(join(process.cwd(), 'src/lib/ldraw/fixtures', COURSE_ROBOT_FILE), 'utf8');
const table = realBoxTable();
const robot = courseRobot(text, table)!;
const read = readLdraw(text, COURSE_ROBOT_FILE);
if (!read.ok) throw new Error(read.message);
const found = robotFromModel(read.model, table);
if (!found.ok) throw new Error(found.message);
const geometry = movingGeometry(read.model, found.robot.frame, table, COURSE_MOVING);
const parts = { moving: geometry.parts, body: geometry.body };

const opened: Blockly.Workspace[] = [];
beforeAll(() => registerBlocks());
afterEach(() => {
  for (const workspace of opened.splice(0)) workspace.dispose();
});

/** The blocks as the page's editor would hold them, made into Python for the course robot. */
function python(blocks: readonly BlockState[]) {
  const workspace = new Blockly.Workspace();
  opened.push(workspace);
  const program: ProgramTab[] = [{ id: MAIN_TAB_ID, name: 'main', workspace }];
  linkTab(workspace, () => program, null);
  loadWorkspace(workspace, programWorkspace(blocks));
  return generateTabs(program, { robot });
}

async function run(level: Level, blocks: readonly BlockState[]): Promise<SimResult> {
  const generated = python(blocks);
  expect(generated.problems).toEqual([]);
  const pixels = scenePixels(level.scene);
  return runProgram(
    loadMicroPython as unknown as LoadMicroPython,
    levelSimInput(level, robot, generated.files, pixels, parts),
    { loadRapier },
  );
}

describe('the course robot', () => {
  it('is the example claw robot with the course’s ports', () => {
    expect(robot.drive).toMatchObject({ left: 'B', right: 'A', motor: 'spike-large' });
    expect(robot.wheels).toMatchObject({ diameterMm: 56, trackMm: 112 });
    expect(robot.motors).toEqual([{ port: 'E', name: 'claw' }]);
    expect(
      robot.sensors.map((sensor) => [sensor.port, sensor.facing, Math.sign(sensor.yMm)]),
    ).toEqual(
      expect.arrayContaining([
        ['C', 'down', 1],
        ['D', 'down', -1],
      ]),
    );
    expect(robot.model?.moving).toEqual(COURSE_MOVING);
  });
});

describe('the course', () => {
  it('names every level once, and each goal its own zones and parcels', () => {
    const ids = LEVELS.map((level) => level.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(UNITS.map((unit) => unit.number)).toEqual(UNITS.map((_, index) => index));
    for (const level of LEVELS) {
      expect(level.unit).toBe(UNITS.find((unit) => unit.levels.includes(level))?.id);
      const zones = new Set(level.scene.zones.map((zone) => zone.id));
      const parcels = new Set(level.scene.parcels.map((parcel) => parcel.id));
      for (const goal of level.goals) {
        if ('zone' in goal) expect(zones, `${level.id}: ${goal.zone}`).toContain(goal.zone);
        if ('parcel' in goal) expect(parcels, `${level.id}: ${goal.parcel}`).toContain(goal.parcel);
      }
      expect(level.hints.length, level.id).toBeGreaterThanOrEqual(2);
      // The robot starts on the mat.
      expect(level.start.xMm).toBeGreaterThan(0);
      expect(level.start.xMm).toBeLessThan(level.scene.widthMm);
      expect(level.start.yMm).toBeGreaterThan(0);
      expect(level.start.yMm).toBeLessThan(level.scene.heightMm);
    }
  });
});

describe.each(LEVELS.map((level) => [level.id, level] as const))('level %s', (_, level) => {
  it('passes with its solution, in its best number of blocks or fewer', async () => {
    const result = await run(level, level.solution);
    const shape = programShape(programWorkspace(level.solution));
    const verdict = checkRun(level, result, shape, footprint(robot));
    expect(verdict.goals.filter((goal) => !goal.ok).map((goal) => goal.message)).toEqual([]);
    expect(verdict.passed).toBe(true);
    expect(verdict.blocks).toBeLessThanOrEqual(level.best);
    expect(verdict.stars).toBe(3);
    // The solution uses only the level's blocks.
    const offered = new Set(level.blocks.map((item) => item.type));
    for (const block of shape.blocks.filter((each) => !each.type.startsWith('math_'))) {
      expect(offered, `${level.id}: ${block.type}`).toContain(block.type);
    }
    if (level.prediction) {
      const end = result.frames.at(-1)!.pose;
      expect(zoneAt(level.scene, end.xMm, end.yMm)?.id).toBe(level.prediction.answer);
    }
  });

  if (level.kind === 'fix') {
    it('does not pass with the program it starts with', async () => {
      const result = await run(level, level.program);
      const verdict = checkRun(
        level,
        result,
        programShape(programWorkspace(level.program)),
        footprint(robot),
      );
      expect(verdict.passed).toBe(false);
    });
  }
});
