import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as Blockly from 'blockly/core';
import { loadMicroPython } from '@micropython/micropython-webassembly-pyscript';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { generateTabs } from '../blocks/generator';
import { loadWorkspace, registerBlocks } from '../blocks/register';
import { MAIN_TAB_ID, linkTab, type ProgramTab } from '../blocks/tabs';
import { movingGeometry } from '../ldraw/moving';
import { realBoxTable } from '../ldraw/test-models';
import { footprint } from '../robots/shape';
import { loadRapier } from '../sim/expect-runs';
import { busyRun } from '../sim/run';
import { runProgram, type LoadMicroPython } from '../sim/runner';
import { changeVariable, forever, move, moveBy, repeat, setNumber, turn, variable } from './blocks';
import { ALL_LEVELS, UNITS } from './cards';
import { checkRun } from './check';
import { coachHelps } from './coach/scope';
import { COURSE_MOVING, COURSE_ROBOTS, readCourseRobot } from './course-robot';
import {
  DRAW_HREF,
  DRAW_LEVEL,
  drawingSays,
  SHAPES,
  shapePoints,
  type Point,
  type ShapeId,
} from './draw';
import { hasLine, lineOf } from './drawn-line';
import { runLimitMs, startWorkspace } from './level';
import { programShape, programWorkspace, type BlockState, type WorkspaceState } from './program';
import { RESERVED_LEVEL_IDS } from './projects';
import { levelSimInput } from './run-input';
import { scenePixels } from './scene';
import { showsHowToPass } from './watch';

const table = realBoxTable();
const read = readCourseRobot(
  readFileSync(join(process.cwd(), 'src/lib/ldraw/fixtures', COURSE_ROBOTS.claw.file), 'utf8'),
  table,
  'claw',
)!;
const { robot } = read;
const geometry = movingGeometry(read.model, read.found.frame, table, COURSE_MOVING);
const parts = { moving: geometry.parts, body: geometry.body };

const opened: Blockly.Workspace[] = [];
beforeAll(() => registerBlocks());
afterEach(() => {
  for (const workspace of opened.splice(0)) workspace.dispose();
});

async function run(state: WorkspaceState) {
  const workspace = new Blockly.Workspace();
  opened.push(workspace);
  const program: ProgramTab[] = [{ id: MAIN_TAB_ID, name: 'main', workspace }];
  linkTab(workspace, () => program, null);
  loadWorkspace(workspace, state);
  const { files, problems } = generateTabs(program, { robot });
  expect(problems).toEqual([]);
  const result = await runProgram(
    loadMicroPython as unknown as LoadMicroPython,
    levelSimInput(DRAW_LEVEL, robot, files, scenePixels(DRAW_LEVEL.scene), parts),
    { loadRapier },
  );
  const verdict = checkRun(DRAW_LEVEL, result, programShape(state), footprint(robot));
  return { result, verdict };
}
const runBlocks = (blocks: readonly BlockState[]) =>
  run(programWorkspace(blocks, [], DRAW_LEVEL.variables ?? []));

const square = (mm: number) => repeat(4, [move(mm), turn(90)]);
/** Each picture to try as a child would build it, from the blocks the page gives. */
const PROGRAMS: Readonly<Record<ShapeId, readonly BlockState[]>> = {
  square: [square(200)],
  triangle: [repeat(3, [move(200), turn(120)])],
  star: [repeat(5, [move(250), turn(144)])],
  circle: [repeat(36, [move(20), turn(10)])],
  flower: [repeat(8, [square(150), turn(45)])],
  spiral: [
    setNumber('size', 20),
    repeat(16, [moveBy(variable('size')), turn(90), changeVariable('size', 15)]),
  ],
};

/** How far a point is from the nearest place on a line through these points, mm. */
function offLine(points: readonly Point[], [x, y]: Point): number {
  return Math.min(
    ...points.slice(1).map(([bx, by], k) => {
      const [ax, ay] = points[k]!;
      const [dx, dy] = [bx - ax, by - ay];
      const along = ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1);
      const share = Math.max(0, Math.min(1, along));
      return Math.hypot(x - ax - share * dx, y - ay - share * dy);
    }),
  );
}

describe('Draw with the robot (ADR 0059)', () => {
  it('is beside the course: not a level of it, with nothing asked and nothing to pass', () => {
    expect(ALL_LEVELS.map((level) => level.id)).not.toContain(DRAW_LEVEL.id);
    expect(UNITS.map((unit) => unit.id)).not.toContain(DRAW_LEVEL.unit);
    expect(RESERVED_LEVEL_IDS).toContain(DRAW_LEVEL.id);
    expect(DRAW_HREF).toBe('/learn/draw');
    expect(DRAW_LEVEL.free).toBe(true);
    expect(DRAW_LEVEL.goals).toEqual([]);
    expect(showsHowToPass(DRAW_LEVEL)).toBe(false);
    expect(coachHelps(DRAW_LEVEL)).toBe(false);
  });

  it('draws something at the first Run', async () => {
    const { result } = await run(startWorkspace(DRAW_LEVEL));
    expect(result.end.reason).toBe('finished');
    const line = lineOf(result.frames);
    expect(hasLine(line)).toBe(true);
    expect(line.at(-1)!.alongMm).toBeCloseTo(200, 0);
  });

  it.each(SHAPES)('the dots of the %s are what the robot draws, all on the mat', async (shape) => {
    const points = shapePoints(shape);
    for (const [x, y] of points) {
      expect(x).toBeGreaterThan(100);
      expect(x).toBeLessThan(DRAW_LEVEL.scene.widthMm - 100);
      expect(y).toBeGreaterThan(100);
      expect(y).toBeLessThan(DRAW_LEVEL.scene.heightMm - 100);
    }
    const { result } = await runBlocks(PROGRAMS[shape]);
    expect(result.end.reason).toBe('finished');
    const line = lineOf(result.frames).map(({ xMm, yMm }): Point => [xMm, yMm]);
    // Every point of the line is on the dots, and every corner of the dots is on the line.
    expect(Math.max(...line.map((point) => offLine(points, point)))).toBeLessThan(2);
    expect(Math.max(...points.map((point) => offLine(line, point)))).toBeLessThan(2);
    // A closed picture ends where it began.
    if (shape !== 'spiral') {
      expect(offLine([line[0]!, line[0]!], line.at(-1)!)).toBeLessThan(2);
    }
    // The longest, the flower's eight squares, is done well before the time is up.
    expect(result.timeMs).toBeLessThan(DRAW_LEVEL.seconds! * 1000 * 0.6);
  });

  it('stops a program without an end, and says so without calling it a failure', async () => {
    const { result, verdict } = await runBlocks([forever([move(20), turn(10)])]);
    expect(result.end.reason).toBe('time');
    expect(verdict.passed).toBe(true);
    expect(verdict.endedSaid).toEqual([{ key: 'check.timeUp', values: { seconds: 120 } }]);
    expect(hasLine(lineOf(result.frames))).toBe(true);
  });

  it('says a device is too slow for a drawing, not that the robot stood or a loop is empty', () => {
    // Twice the time of a level's run, before that is said.
    expect(runLimitMs(DRAW_LEVEL)).toBe(60_000);
    expect(runLimitMs({})).toBeUndefined();
    const state = programWorkspace([repeat(1000, [move(20), turn(10)])], [], []);
    const input = levelSimInput(DRAW_LEVEL, robot, [], scenePixels(DRAW_LEVEL.scene), parts);
    const result = busyRun(input);
    const verdict = checkRun(DRAW_LEVEL, result, programShape(state), footprint(robot));
    // What a level says of it, which is not true here.
    expect(verdict.endedSaid).toEqual([{ key: 'check.busy' }]);
    const drawn = hasLine(lineOf(result.frames));
    const said = verdict.endedSaid.map((each) => each.key);
    expect(drawingSays(result.end.reason, drawn, said)).toEqual({
      title: 'draw.tooLong',
      said: [],
    });
    // The other ends are as they were.
    expect(drawingSays('finished', false, ['x'])).toEqual({ title: 'draw.none', said: ['x'] });
    expect(drawingSays('time', true, ['x'])).toEqual({ title: 'draw.yours', said: ['x'] });
  });
});
