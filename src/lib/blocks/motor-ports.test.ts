/**
 * A motor block the child adds takes its port from the program's robot (ADR 0016, amendment "new
 * motor blocks take the robot's ports", the second PR #289 follow-up): the robot's motor that is not
 * a wheel (its claw) first, then a port it leaves free, never a wheel. The toolbox's flyouts (which
 * the search box and the touch sheet show), a motor's "set up" block, and ⊕ on a motor block when
 * it is pressed. Without a robot, as before; blocks that are opened, pasted or read back keep
 * their ports.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import * as Blockly from 'blockly/core';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { NO_HINTS, hintsFromKey } from './fields/hints';
import { generateTabs } from './generator';
import { addMotor, motorsOf } from './more-motors';
import { loadWorkspace, registerBlocks } from './register';
import {
  controllerFlyout,
  motorsFlyout,
  movementFlyout,
  newMotorPort,
  newMotorPorts,
  newMotorSet,
  wheelPortsOf,
  type SimpleToolboxState,
} from './simple-toolbox';
import { MAIN_TAB_ID, linkTab, type ProgramTab } from './tabs';
import { newSetupPort, setupFlyout, type FlyoutItem } from './toolbox';
import { pythonForEditing, readTabPython } from './from-python/tab';
import { newRobot, type RobotProfile } from '../robots/profile';

/** The maintainer's claw robot ("Robot 1"): wheels B (left) and A, the claw D, colour F and E. */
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
/** A robot wired left C, right D, with nothing else. */
const WIRED: RobotProfile = {
  ...newRobot('Wired'),
  id: 'r-wired',
  drive: { left: 'C', right: 'D', mirrored: 'left', motor: 'spike-medium' },
};
/** Wheels A and B, a colour sensor on every other port: no port is free. */
const FULL: RobotProfile = {
  ...newRobot('Full'),
  id: 'r-full',
  sensors: (['C', 'D', 'E', 'F'] as const).map((port, index) => ({
    type: 'color' as const,
    port,
    xMm: 60,
    yMm: 30 - index * 20,
    facing: 'down' as const,
  })),
};

const NO_HUB: SimpleToolboxState = { hints: NO_HINTS, movement: null };
const withRobot = (robot: RobotProfile | null, state = NO_HUB): SimpleToolboxState => ({
  ...state,
  robot,
});
const blocksIn = (items: readonly FlyoutItem[]) => items.filter((item) => item.kind === 'block');
const fieldsOf = (items: readonly FlyoutItem[], type: string) =>
  blocksIn(items).find((item) => item.type === type)?.fields as Record<string, unknown> | undefined;

beforeAll(() => registerBlocks());

describe('a new motor block takes the robot’s port', () => {
  it('takes the claw robot’s claw D, then the free C, never a wheel', () => {
    expect(newMotorPort(withRobot(CLAW))).toBe('D');
    expect(newMotorPorts(withRobot(CLAW), 6)).toEqual(['D', 'C', 'E', 'F']);
    // With a drive block in the program (its wheels are the robot's, B and A): the same.
    expect(newMotorPorts(withRobot(CLAW, { hints: NO_HINTS, movement: ['B', 'A'] }), 6)).toEqual([
      'D',
      'C',
      'E',
      'F',
    ]);
    // Every motor block in the Motors category.
    const motors = blocksIn(motorsFlyout(withRobot(CLAW)));
    expect(motors.length).toBeGreaterThan(5);
    expect(new Set(motors.map((item) => (item.fields as Record<string, unknown>).PORT))).toEqual(
      new Set(['D']),
    );
  });

  it('never takes a wheel of a robot wired C and D (before, a drive block made it take C)', () => {
    // No other motor: the first port the robot leaves free, A.
    expect(newMotorPort(withRobot(WIRED))).toBe('A');
    expect(newMotorPorts(withRobot(WIRED, { hints: NO_HINTS, movement: ['C', 'D'] }), 6)).toEqual([
      'A',
      'B',
      'E',
      'F',
    ]);
    // A program whose blocks drive: its wheels are the robot's, not MatPilot's default A and B.
    expect(wheelPortsOf([], WIRED)).toEqual(['C', 'D']);
  });

  it('takes the robot’s other motors in the Robots page’s order', () => {
    const two: RobotProfile = {
      ...WIRED,
      motors: [
        { port: 'F', name: 'claw' },
        { port: 'E', name: 'arm' },
      ],
    };
    expect(newMotorPorts(withRobot(two), 3)).toEqual(['F', 'E', 'A']);
  });

  it('keeps off the wheels when every other port has a sensor', () => {
    expect(newMotorPort(withRobot(FULL))).toBe('C');
    expect(newMotorPorts(withRobot(FULL), 6)).toEqual(['C', 'D', 'E', 'F']);
  });

  it('keeps off a “set movement motors” block’s wheels too', () => {
    // The claw robot with its wheels set on C and D by a block: neither, nor B and A.
    const state = withRobot(CLAW, { hints: NO_HINTS, movement: ['C', 'D'] });
    expect(newMotorPorts(state, 6)).toEqual(['E', 'F']);
  });

  it('prefers the robot’s claw to the hub’s report, and the hub’s motor to a free port', () => {
    const hints = hintsFromKey('A=motor:48 B=motor:48 C=- D=motor:49 E=color:61 F=motor:48');
    expect(newMotorPorts(withRobot(CLAW, { hints, movement: null }), 3)).toEqual(['D', 'C', 'E']);
    // A robot without another motor: the motor the hub sees on F (none of its devices).
    const rover: RobotProfile = { ...newRobot('Rover'), id: 'r-rover' };
    const roverHints = hintsFromKey('A=motor:48 B=motor:48 C=color:61 D=- E=- F=motor:49');
    expect(newMotorPort(withRobot(rover, { hints: roverHints, movement: null }))).toBe('F');
  });

  it('keeps today’s ports with no robot', () => {
    expect(newMotorPort(withRobot(null))).toBe('A');
    expect(newMotorPort(withRobot(null, { hints: NO_HINTS, movement: ['A', 'B'] }))).toBe('C');
    expect(newMotorSet(withRobot(null, { hints: NO_HINTS, movement: ['A', 'B'] }))).toBe('C+D+');
    expect(wheelPortsOf([], null)).toBeNull();
    expect(fieldsOf(movementFlyout(NO_HUB), 'mp_move_motors')?.PORTS).toBe('AB');
  });
});

describe('the other blocks that pick a motor’s port', () => {
  it('starts “set movement motors” on the robot’s wheels', () => {
    expect(fieldsOf(movementFlyout(withRobot(CLAW)), 'mp_move_motors')?.PORTS).toBe('BA');
    expect(fieldsOf(movementFlyout(withRobot(WIRED)), 'mp_move_motors')?.PORTS).toBe('CD');
  });

  it('gives the Controller’s motor the claw, and its two motors the claw and a free port', () => {
    const items = controllerFlyout(withRobot(CLAW));
    const motors = blocksIn(items)
      .filter((item) => item.type === 'mp_ctrl_motor')
      .map((item) => (item.fields as Record<string, unknown>).MOTORS);
    expect(motors).toEqual(['D+', 'D+C+']);
    expect(newMotorSet(withRobot(WIRED))).toBe('A+B+');
  });

  it('gives a motor’s “set up” block (the detailed blocks) the claw, else a free port', () => {
    expect(newSetupPort('Motor', [], CLAW)).toBe('D');
    expect(newSetupPort('Motor', ['D'], CLAW)).toBe('C');
    expect(newSetupPort('Motor', [], WIRED)).toBe('A');
    expect(newSetupPort('Motor', [], FULL)).toBe('C');
    expect(newSetupPort('Motor', ['C', 'D', 'E', 'F'], FULL)).toBe('C');
    // Without a robot: the bench layout, as before.
    expect(newSetupPort('Motor', [])).toBe('A');
    const setup = setupFlyout({
      devices: [],
      variableNames: { Motor: [], ColorSensor: [], UltrasonicSensor: [], ForceSensor: [] },
      hasSetupBlock: true,
      robot: CLAW,
    });
    expect(fieldsOf(setup, 'mp_setup_motor')?.PORT).toBe('D');
  });
});

// ---------------------------------------------------------------------------------------------
// ⊕ on a motor block, and blocks that are not added from the toolbox
// ---------------------------------------------------------------------------------------------

const workspaces: Blockly.Workspace[] = [];
afterEach(() => {
  for (const workspace of workspaces.splice(0)) workspace.dispose();
});

/** A program's main tab, linked to an editor whose program is for `robot`. */
function program(robot: RobotProfile | null, state?: object): Blockly.Workspace {
  const workspace = new Blockly.Workspace();
  workspaces.push(workspace);
  const tabs: ProgramTab[] = [{ id: MAIN_TAB_ID, name: 'main', workspace }];
  linkTab(workspace, () => tabs, {
    moveToTab: () => undefined,
    deleteSharedVariable: () => undefined,
    programRobot: () => robot,
  });
  if (state) loadWorkspace(workspace, state);
  return workspace;
}

const runFor = (port: string) => ({
  type: 'mp_motor_run_for',
  fields: { PORT: port, DIRECTION: 'CLOCKWISE', UNIT: 'ROTATIONS' },
  inputs: { AMOUNT: { shadow: { type: 'math_number', fields: { NUM: 1 } } } },
});
const portsOf = (block: Blockly.Block) => motorsOf(block).map((motor) => motor.port);

describe('⊕ takes the next suitable port', () => {
  it('adds the claw robot’s claw, then a free port, never a wheel', () => {
    const block = Blockly.serialization.blocks.append(runFor('C'), program(CLAW));
    addMotor(block);
    expect(portsOf(block)).toEqual(['C', 'D']);
    addMotor(block);
    // Nothing free is left: the robot's colour sensors, not its wheels.
    expect(portsOf(block)).toEqual(['C', 'D', 'E']);
    const claw = Blockly.serialization.blocks.append(runFor('D'), program(CLAW));
    addMotor(claw);
    expect(portsOf(claw)).toEqual(['D', 'C']);
  });

  it('keeps off a robot wired C and D', () => {
    const block = Blockly.serialization.blocks.append(runFor('E'), program(WIRED));
    addMotor(block);
    addMotor(block);
    // After E, going round: F, then A (C and D are the wheels).
    expect(portsOf(block)).toEqual(['E', 'F', 'A']);
  });

  it('is as before with no robot, and with no editor to give one', () => {
    const unlinked = new Blockly.Workspace();
    workspaces.push(unlinked);
    // (A Learn level's editor gives no robot: `programRobot` in ./editor.ts.)
    for (const workspace of [program(null), unlinked]) {
      Blockly.serialization.blocks.append({ type: 'mp_move_stop', x: 0, y: 300 }, workspace);
      const block = Blockly.serialization.blocks.append(runFor('C'), workspace);
      addMotor(block);
      addMotor(block);
      expect(portsOf(block)).toEqual(['C', 'D', 'E']);
    }
  });
});

describe('blocks that are not added from the toolbox keep their motors', () => {
  /** "when the program starts", then motors A and B (the claw robot's wheels) turned by ⊕. */
  const KEPT = {
    blocks: {
      languageVersion: 0,
      blocks: [
        {
          type: 'mp_program',
          x: 0,
          y: 0,
          next: {
            block: {
              ...runFor('A'),
              fields: {
                ...runFor('A').fields,
                PORT1: 'B',
                DIRECTION1: 'COUNTERCLOCKWISE',
              },
              extraState: { more: [{ port: 'B', direction: 'COUNTERCLOCKWISE' }] },
            },
          },
        },
      ],
    },
  };

  it('when a program for the claw robot is opened, pasted and read back from Python', () => {
    const workspace = program(CLAW, KEPT);
    const block = workspace.getBlocksByType('mp_motor_run_for', false)[0]!;
    expect(portsOf(block)).toEqual(['A', 'B']);
    // Pasted: Blockly's copy is the block's saved state.
    const other = program(CLAW);
    const pasted = Blockly.serialization.blocks.append(
      Blockly.serialization.blocks.save(block)!,
      other,
    );
    expect(portsOf(pasted)).toEqual(['A', 'B']);
    // Read back from its Python.
    const tabs: ProgramTab[] = [{ id: MAIN_TAB_ID, name: 'main', workspace }];
    const edit = pythonForEditing(tabs, MAIN_TAB_ID, { robot: CLAW });
    const read = readTabPython(tabs, MAIN_TAB_ID, edit.text);
    expect(read.problems).toEqual([]);
    const back = program(CLAW);
    Blockly.serialization.workspaces.load(read.state!, back);
    expect(portsOf(back.getBlocksByType('mp_motor_run_for', false)[0]!)).toEqual(['A', 'B']);
    // And the Python names A and B, as before.
    const python = generateTabs(tabs, { robot: CLAW })
      .files.map((file) => file.code)
      .join('\n');
    expect(python).toContain('Port.A');
    expect(python).toContain('Port.B');
  });
});

describe('only the toolbox and ⊕ choose a motor’s port from the robot', () => {
  /** Every TypeScript source under src/, tests left out. */
  function sources(dir: string): string[] {
    return readdirSync(dir).flatMap((name) => {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) return sources(path);
      return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
    });
  }
  const users = (pattern: RegExp) => {
    const root = join(process.cwd(), 'src');
    return sources(root)
      .filter((path) => pattern.test(readFileSync(path, 'utf8')))
      .map((path) => relative(root, path).replaceAll('\\', '/'))
      .sort();
  };

  it('is used by the toolbox’s flyouts and ⊕ alone', () => {
    expect(users(/\b(newMotorPorts|newMotorPort|newMotorSet)\b/)).toEqual([
      'lib/blocks/more-motors.ts',
      'lib/blocks/simple-toolbox.ts',
    ]);
    // The program's robot reaches a block only through its tab's link to the editor: ⊕ for a
    // port, and the port pickers for the robot's names, which choose no port (./port-names.test.ts).
    expect(users(/\bprogramRobot(\?\.?)?\(|\bprogramRobot: \(\) =>/)).toEqual([
      'lib/blocks/editor.ts',
      'lib/blocks/fields/port.ts',
      'lib/blocks/more-motors.ts',
      'lib/blocks/tabs.ts',
    ]);
  });
});
