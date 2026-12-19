/**
 * The port picker names the robot's devices (ADR 0016, amendment "the port picker names the
 * robot's devices", the third PR #289 follow-up): "F: left colour sensor", "D: claw motor",
 * "B: left wheel", in the blocks' language. The value in the block and the Python stay the port's
 * letter. (The pickers' drawing needs a browser: scripts/e2e/blocks_robot.py, `port_names`.)
 */
import * as Blockly from 'blockly/core';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { FieldPortList, portLabel, robotPortNames, roleName } from './fields/port';
import { generateTabs } from './generator';
import {
  ENGLISH_BLOCKS,
  applyBlockLanguage,
  loadBlockLanguage,
  loadWorkspace,
  registerBlocks,
  type BlockLanguage,
} from './register';
import { MAIN_TAB_ID, linkTab, type ProgramTab } from './tabs';
import { newRobot, type RobotProfile } from '../robots/profile';

/** The maintainer's claw robot ("Robot 1"): wheels B (left) and A, "Motor 1" D, colour F and E. */
const CLAW: RobotProfile = {
  ...newRobot('Robot 1'),
  id: 'r-claw',
  drive: { left: 'B', right: 'A', mirrored: 'left', motor: 'spike-large' },
  motors: [{ port: 'D', name: 'Motor 1' }],
  sensors: [
    { type: 'color', port: 'F', xMm: 60, yMm: 16, facing: 'down' },
    { type: 'color', port: 'E', xMm: 60, yMm: -16, facing: 'down' },
  ],
};
/** The Learn course's claw robot: its claw motor is named "claw", and a distance sensor on F. */
const COURSE: RobotProfile = {
  ...CLAW,
  id: 'r-course',
  name: 'Claw robot',
  motors: [{ port: 'E', name: 'claw' }],
  sensors: [
    { type: 'color', port: 'C', xMm: 60, yMm: 16, facing: 'down' },
    { type: 'color', port: 'D', xMm: 60, yMm: -16, facing: 'down' },
    { type: 'distance', port: 'F', xMm: -90, yMm: 0, facing: 'backward' },
  ],
};

const names = (robot: RobotProfile | null, want: Parameters<typeof robotPortNames>[1] = null) =>
  Object.fromEntries(
    Object.entries(robotPortNames(robot, want)).map(([port, each]) => [port, each.name]),
  );

let thai: BlockLanguage;
beforeAll(async () => {
  registerBlocks();
  thai = await loadBlockLanguage('th');
});
afterAll(() => applyBlockLanguage(ENGLISH_BLOCKS));

describe('what each port is called on the robot', () => {
  it('names the wheels, the motors and the sensors, left and right', () => {
    expect(names(CLAW)).toEqual({
      B: 'left wheel',
      A: 'right wheel',
      D: 'Motor 1',
      F: 'left colour sensor',
      E: 'right colour sensor',
    });
    // A motor named for what it moves: "claw motor"; one sensor of a kind has no side.
    expect(names(COURSE)).toMatchObject({ E: 'claw motor', F: 'distance sensor' });
    expect(roleName({ kind: 'force', side: null })).toBe('touch sensor');
    expect(roleName({ kind: 'color', side: 'middle' })).toBe('middle colour sensor');
    expect(roleName({ kind: 'motor', name: '  ' })).toBe('motor');
    expect(names(null)).toEqual({});
  });

  it('marks the devices of the kind the block wants', () => {
    const colour = robotPortNames(CLAW, 'color');
    expect(colour.F?.fits).toBe(true);
    expect(colour.D?.fits).toBe(false);
    const motor = robotPortNames(CLAW, 'motor');
    expect([motor.A?.fits, motor.B?.fits, motor.D?.fits, motor.F?.fits]).toEqual([
      true,
      true,
      true,
      false,
    ]);
  });

  it('says them in Thai when the blocks are in Thai', () => {
    applyBlockLanguage(thai);
    try {
      expect(names(CLAW)).toEqual({
        B: 'ล้อซ้าย',
        A: 'ล้อขวา',
        D: 'Motor 1',
        F: 'เซนเซอร์สีตัวซ้าย',
        E: 'เซนเซอร์สีตัวขวา',
      });
      expect(names(COURSE)).toMatchObject({ E: 'มอเตอร์ claw', F: 'เซนเซอร์วัดระยะ' });
      expect(roleName({ kind: 'force', side: 'left' })).toBe('เซนเซอร์สัมผัสตัวซ้าย');
    } finally {
      applyBlockLanguage(ENGLISH_BLOCKS);
    }
  });

  it('writes a port with its name, or the letter alone', () => {
    const claw = robotPortNames(CLAW);
    expect(portLabel('F', claw)).toBe('F: left colour sensor');
    expect(portLabel('C', claw)).toBe('C');
    expect(portLabel('F', {})).toBe('F');
  });
});

// ---------------------------------------------------------------------------------------------
// A detailed "set up" block's list of ports
// ---------------------------------------------------------------------------------------------

const workspaces: Blockly.Workspace[] = [];
afterEach(() => {
  for (const workspace of workspaces.splice(0)) workspace.dispose();
});

/** A program with a colour sensor set up on F, in an editor whose program is for `robot`. */
function program(robot: RobotProfile | null): ProgramTab[] {
  const workspace = new Blockly.Workspace();
  workspaces.push(workspace);
  const tabs: ProgramTab[] = [{ id: MAIN_TAB_ID, name: 'main', workspace }];
  linkTab(workspace, () => tabs, {
    moveToTab: () => undefined,
    deleteSharedVariable: () => undefined,
    programRobot: () => robot,
  });
  loadWorkspace(workspace, {
    blocks: {
      languageVersion: 0,
      blocks: [
        {
          type: 'mp_setup',
          x: 0,
          y: 0,
          inputs: {
            DEVICES: {
              block: {
                type: 'mp_setup_color_sensor',
                fields: { VAR: { id: 'v-eye' }, PORT: 'F' },
              },
            },
          },
        },
        { type: 'mp_program', x: 0, y: 200 },
      ],
    },
    variables: [{ name: 'eye', id: 'v-eye', type: 'ColorSensor' }],
  });
  return tabs;
}

const portField = (tabs: readonly ProgramTab[]) =>
  tabs[0]!.workspace.getBlocksByType('mp_setup_color_sensor', false)[0]!.getField('PORT')!;

describe('a “set up” block’s port list', () => {
  it('names the robot’s devices in its list, and shows the letter on the block', () => {
    const tabs = program(CLAW);
    const field = portField(tabs);
    expect(field).toBeInstanceOf(FieldPortList);
    const options = (field as FieldPortList).getOptions(false).map(([label]) => label);
    expect(options).toEqual([
      'A: right wheel',
      'B: left wheel',
      'C',
      'D: Motor 1',
      'E: right colour sensor',
      'F: left colour sensor',
    ]);
    expect(field.getValue()).toBe('F');
    expect(field.getText()).toBe('F');
  });

  it('is the letters alone with no robot', () => {
    const field = portField(program(null)) as FieldPortList;
    expect(field.getOptions(false).map(([label]) => label)).toEqual(['A', 'B', 'C', 'D', 'E', 'F']);
  });

  it('keeps the value and the Python the port’s letter', () => {
    const named = program(CLAW);
    const plain = program(null);
    const python = (tabs: ProgramTab[]) =>
      generateTabs(tabs, { robot: CLAW })
        .files.map((file) => file.code)
        .join('\n');
    expect(python(named)).toContain('Port.F');
    expect(python(named)).toBe(python(plain));
    // The saved program, block ids aside (each workspace makes its own).
    const saved = (tabs: ProgramTab[]) =>
      JSON.stringify(Blockly.serialization.workspaces.save(tabs[0]!.workspace)).replace(
        /"id":"[^"]*"/g,
        '',
      );
    expect(saved(named)).toContain('"PORT":"F"');
    expect(saved(named)).toBe(saved(plain));
  });
});
