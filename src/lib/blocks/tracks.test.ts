/**
 * The Python of a program whose robot is on tracks (ADR 0047): one more line in Setup, which makes
 * the drive base steer by the hub's gyro, and nothing else, in every block's program; it compiles,
 * runs in the simulation, is stepped through and debugged as any other, and a tab's Python is read
 * back into the same blocks. A robot on wheels gets the Python it always had.
 */
import * as Blockly from 'blockly/core';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { hubDebugCopy, withoutDebugLines } from '../debug/copy';
import { compilePython } from '../pybricks/compiler';
import { newRobot, onTracks, onWheels, type RobotProfile } from '../robots/profile';
import { runFilesOnTestMat } from '../sim/expect-runs';
import { pythonForEditing, readTabPython } from './from-python/tab';
import { generateTabs, type GenerateOptions } from './generator';
import { NAV_BLOCKS } from './navigator';
import { registerBlocks } from './register';
import { withoutStepMarkers } from './steps';
import { MAIN_TAB_ID } from './tabs';
import {
  asStatements,
  disposeOpened,
  num,
  openProgram,
  toolboxGroups,
  type State,
} from './test-programs';

const GYRO = 'robot.use_gyro(True)  # belts slip as they turn, so the gyro steers\n';

const wheeled: RobotProfile = {
  ...newRobot('Digger'),
  id: 'r-1',
  sensors: [{ type: 'color', port: 'C', xMm: 60, yMm: 0, facing: 'down' }],
};
const digger = onTracks(wheeled);

const move = (mm: number): State => ({
  type: 'mp_move',
  fields: { DIRECTION: 'FORWARD', UNIT: 'MM' },
  inputs: { AMOUNT: num(mm) },
});
const turn = (degrees: number): State => ({
  type: 'mp_move_turn',
  inputs: { ANGLE: num(degrees) },
});
const open = (...program: State[]) => openProgram([{ name: 'main', program, bare: true }]);

beforeAll(() => registerBlocks());
// The compiler's Emscripten loader reads the .wasm from disk only when fetch is absent.
beforeEach(() => {
  vi.stubGlobal('fetch', undefined);
  return () => vi.unstubAllGlobals();
});
afterEach(() => disposeOpened());

const both = (program: ReturnType<typeof openProgram>, options: GenerateOptions = {}) => ({
  belts: generateTabs(program, { ...options, robot: digger, steps: true }),
  wheels: generateTabs(program, { ...options, robot: wheeled, steps: true }),
});

describe('a program for a robot on tracks', () => {
  it('has one line more than on wheels, whatever its blocks, and only when they drive', () => {
    let driving = 0;
    for (const options of [{}, { runTask: true }]) {
      for (const group of toolboxGroups()) {
        const { belts, wheels } = both(
          openProgram([{ name: 'main', program: asStatements(group) }]),
          options,
        );
        for (const [i, file] of wheels.files.entries()) {
          const other = belts.files[i]!;
          const drives = file.code.includes(' = DriveBase(');
          driving += Number(drives);
          expect(other.code.split(GYRO)).toHaveLength(drives ? 2 : 1);
          expect(other.code.replace(GYRO, '')).toBe(file.code);
        }
        // Step through a run and Debug: each file less its marks is the plain file.
        for (const [i, file] of belts.files.entries()) {
          expect(withoutStepMarkers(belts.stepped!.files[i]!.code)).toBe(file.code);
          expect(withoutDebugLines(hubDebugCopy(belts)!.files[i]!.code)).toBe(file.code);
        }
      }
    }
    expect(driving).toBeGreaterThan(4);
  });

  it('says it right after the drive base is made, and compiles', async () => {
    const [main] = generateTabs(open(move(100), turn(90)), { robot: digger }).files;
    expect(main!.code).toMatch(/\nrobot = DriveBase\([^\n]*\)\nrobot\.use_gyro\(True\) {2}# belts/);
    const outcome = await compilePython(main!.code);
    expect(outcome.ok, outcome.ok ? '' : outcome.error.message).toBe(true);
  });

  it('is the Python it always was on wheels, and with the gyro switched off', () => {
    const python = (robot: RobotProfile | null) =>
      generateTabs(open(move(100), turn(90)), { robot }).files.map((file) => file.code);
    expect(python(wheeled).join('')).not.toContain('use_gyro');
    expect(python(null).join('')).not.toContain('use_gyro');
    expect(python(onWheels(digger))).toEqual(python(wheeled));
    expect(python({ ...digger, tracks: { ...digger.tracks!, gyro: false } })).toEqual(
      python(wheeled),
    );
  });

  it('runs on the mat: along, and round by the gyro, also beside the navigator', async () => {
    const start = { xMm: 1000, yMm: 500, headingDeg: 0 };
    const run = await runFilesOnTestMat(
      generateTabs(open(move(200), turn(90)), { robot: digger }).files,
      { start },
    );
    expect(run.end).toEqual({ reason: 'finished' });
    const end = run.frames.at(-1)!.pose;
    expect(end.xMm).toBeCloseTo(1200, 0);
    expect(Math.abs(end.headingDeg + 90)).toBeLessThan(1);
    expect(run.programDrive).toMatchObject({ gyro: true });

    const navigator = generateTabs(
      open(
        {
          type: NAV_BLOCKS.start,
          inputs: { X: num(1000), Y: num(500), FACING: num(0) },
        },
        { type: NAV_BLOCKS.driveTo, inputs: { X: num(1200), Y: num(600) } },
      ),
      { robot: digger },
    );
    const there = await runFilesOnTestMat(navigator.files, { start });
    expect(there.end).toEqual({ reason: 'finished' });
    expect(Math.abs(there.frames.at(-1)!.pose.xMm - 1200)).toBeLessThan(15);
    expect(Math.abs(there.frames.at(-1)!.pose.yMm - 600)).toBeLessThan(15);
  });

  it('reads back from its Python into the same blocks', () => {
    const tabs = open(move(100), turn(90));
    const options = { robot: digger };
    const before = generateTabs(tabs, options).files[0]!.code;
    const text = pythonForEditing(tabs, MAIN_TAB_ID, options).text;
    expect(text).toContain(GYRO);
    const read = readTabPython(tabs, MAIN_TAB_ID, text.replace('straight(100', 'straight(120'));
    expect(read.problems).toEqual([]);
    Blockly.serialization.workspaces.load(read.state!, tabs[0]!.workspace);
    expect(generateTabs(tabs, options).files[0]!.code).toBe(
      before.replace('straight(100', 'straight(120'),
    );
  });
});
