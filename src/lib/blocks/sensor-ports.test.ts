/**
 * A sensor block the child adds takes its port from the program's robot (ADR 0016, amendment of
 * 2026-12-19, the maintainer's ask): the toolbox's flyouts, which the search box and the touch
 * sheet show too. Blocks that are opened, upgraded, pasted, undone, read back from Python or
 * handed over from the Mats page keep their own ports, and so does their Python.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import * as Blockly from 'blockly/core';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { NO_HINTS, hintsFromKey } from './fields/hints';
import { generateTabs } from './generator';
import { generateSaved } from './headless';
import { stepsToBlocks } from './incoming';
import { loadWorkspace, registerBlocks } from './register';
import {
  conditionsFlyout,
  defaultSecondColourPort,
  movementFlyout,
  newSensorPort,
  sensorsFlyout,
  type SimpleToolboxState,
} from './simple-toolbox';
import { MAIN_TAB_ID, linkTab, type ProgramTab } from './tabs';
import { newSetupPort, setupFlyout, type FlyoutItem, type ToolboxState } from './toolbox';
import { pythonForEditing, readTabPython } from './from-python/tab';
import { COURSE_ROBOT_FILE } from '../learn/course-robot';
import { realBoxTable } from '../ldraw/test-models';
import { exampleRobot } from '../robots/example';
import { newRobot, type RobotProfile } from '../robots/profile';

/**
 * The maintainer's claw robot of 2026-12-18 ("Robot 1" in scripts/e2e/blocks_robot.py): left
 * wheel B, right A, the claw's "Motor 1" on D, colour sensors F (left) and E (right). It has no
 * distance or touch sensor.
 */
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

/** A robot with one of each sensor: colour C, distance F looking back, touch E. */
const ONE_EACH: RobotProfile = {
  ...newRobot('One of each'),
  id: 'r-one',
  sensors: [
    { type: 'color', port: 'C', xMm: 70, yMm: -10, facing: 'down' },
    { type: 'distance', port: 'F', xMm: -60, yMm: 0, facing: 'backward' },
    { type: 'force', port: 'E', xMm: 90, yMm: 0, facing: 'forward' },
  ],
};

/** A robot with only its wheels, A and B. */
const ROVER: RobotProfile = { ...newRobot('Rover'), id: 'r-rover' };

const NO_HUB: SimpleToolboxState = { hints: NO_HINTS, movement: null };
const withRobot = (robot: RobotProfile | null, state = NO_HUB): SimpleToolboxState => ({
  ...state,
  robot,
});

const blocksIn = (items: readonly FlyoutItem[]) => items.filter((item) => item.kind === 'block');
const fieldsOf = (items: readonly FlyoutItem[], type: string) =>
  blocksIn(items).find((item) => item.type === type)?.fields as Record<string, unknown> | undefined;
const portOf = (items: readonly FlyoutItem[], type: string) => fieldsOf(items, type)?.PORT;

beforeAll(() => registerBlocks());

describe('a new sensor block takes the robot’s port', () => {
  it('takes the robot’s one sensor of each kind', () => {
    const state = withRobot(ONE_EACH);
    expect(newSensorPort(state, 'color')).toBe('C');
    expect(newSensorPort(state, 'distance')).toBe('F');
    expect(newSensorPort(state, 'force')).toBe('E');
    const sensors = sensorsFlyout(state);
    expect(portOf(sensors, 'mp_sensor_color_is')).toBe('C');
    expect(portOf(sensors, 'mp_sensor_reflection')).toBe('C');
    expect(portOf(sensors, 'mp_sensor_closer')).toBe('F');
    expect(portOf(sensors, 'mp_sensor_distance')).toBe('F');
    expect(portOf(sensors, 'mp_sensor_pressed')).toBe('E');
    expect(portOf(sensors, 'mp_sensor_force')).toBe('E');
    // The plot idea's distance block too.
    expect(JSON.stringify(blocksIn(sensors).find((item) => item.type === 'mp_plot'))).toContain(
      '"type":"mp_sensor_distance","fields":{"PORT":"F"}',
    );
    const conditions = conditionsFlyout(state);
    expect(portOf(conditions, 'mp_sensor_color_is')).toBe('C');
    expect(portOf(conditions, 'mp_sensor_color')).toBe('C');
    expect(portOf(conditions, 'mp_sensor_closer')).toBe('F');
    expect(portOf(conditions, 'mp_sensor_pressed')).toBe('E');
    // Every sensor port in Conditions, the "switch on", "when" and idea blocks inside included.
    const text = JSON.stringify(conditions);
    expect(text).not.toMatch(/"mp_sensor_color(_is)?","fields":\{"PORT":"[^C]"/);
    expect(text).not.toMatch(/"mp_sensor_closer","fields":\{"PORT":"[^F]"/);
    expect(portOf(movementFlyout(state), 'mp_move_until')).toBe('C');
    expect(portOf(movementFlyout(state), 'mp_follow_line')).toBe('C');
  });

  it('takes the left one of two colour sensors, and both, left and right, for a block with two', () => {
    const state = withRobot(CLAW);
    // F is the claw robot's left colour sensor; port order would have given E, its right one.
    expect(newSensorPort(state, 'color')).toBe('F');
    expect(portOf(sensorsFlyout(state), 'mp_sensor_color_is')).toBe('F');
    expect(portOf(conditionsFlyout(state), 'mp_sensor_color')).toBe('F');
    const movement = movementFlyout(state);
    expect(fieldsOf(movement, 'mp_move_until')).toEqual({
      DIRECTION: 'FORWARD',
      PORT: 'F',
      TARGET: 'LINE',
    });
    expect(fieldsOf(movement, 'mp_follow_line')).toEqual({ PORT: 'F', EDGE: 'LEFT' });
    // Follows with the left one, stops when the other one sees the line.
    expect(fieldsOf(movement, 'mp_follow_line_until')).toEqual({
      PORT: 'F',
      EDGE: 'LEFT',
      STOP_PORT: 'E',
    });
    // Left and right by where they sit, not by port order (which would swap them here).
    for (const type of ['mp_follow_between', 'mp_follow_between_until']) {
      expect(fieldsOf(movement, type), type).toEqual({ LEFT_PORT: 'F', RIGHT_PORT: 'E' });
    }
    expect(fieldsOf(movement, 'mp_line_up')).toEqual({
      DIRECTION: 'FORWARD',
      LEFT_PORT: 'F',
      RIGHT_PORT: 'E',
    });
  });

  it('gives the Robots page’s example claw robot its colour sensors D (left) and C (right)', () => {
    const text = readFileSync(
      join(process.cwd(), 'src/lib/ldraw/fixtures', COURSE_ROBOT_FILE),
      'utf8',
    );
    const example = exampleRobot(text, realBoxTable());
    expect(example).not.toBeNull();
    const state = withRobot(example);
    expect(newSensorPort(state, 'color')).toBe('D');
    expect(fieldsOf(movementFlyout(state), 'mp_line_up')).toMatchObject({
      LEFT_PORT: 'D',
      RIGHT_PORT: 'C',
    });
    // No distance or touch sensor; it uses A, B (wheels), C, D (colour) and E (the claw): F.
    expect(newSensorPort(state, 'distance')).toBe('F');
    expect(newSensorPort(state, 'force')).toBe('F');
  });

  it('takes the leftmost and the rightmost of three colour sensors for a block with two', () => {
    const three: RobotProfile = {
      ...CLAW,
      sensors: [
        { type: 'color', port: 'C', xMm: 60, yMm: 0, facing: 'down' },
        { type: 'color', port: 'E', xMm: 60, yMm: -24, facing: 'down' },
        { type: 'color', port: 'F', xMm: 60, yMm: 24, facing: 'down' },
      ],
    };
    const movement = movementFlyout(withRobot(three));
    expect(fieldsOf(movement, 'mp_follow_line_until')).toEqual({
      PORT: 'F',
      EDGE: 'LEFT',
      STOP_PORT: 'C',
    });
    expect(fieldsOf(movement, 'mp_line_up')).toMatchObject({ LEFT_PORT: 'F', RIGHT_PORT: 'E' });
  });

  it('keeps today’s ports with no robot', () => {
    for (const state of [NO_HUB, withRobot(null)]) {
      expect(newSensorPort(state, 'color')).toBe('D');
      expect(newSensorPort(state, 'distance')).toBe('E');
      expect(newSensorPort(state, 'force')).toBe('F');
    }
    // The flyouts are exactly what they were, with or without `robot: null`.
    expect(sensorsFlyout(withRobot(null))).toEqual(sensorsFlyout(NO_HUB));
    expect(conditionsFlyout(withRobot(null))).toEqual(conditionsFlyout(NO_HUB));
    expect(movementFlyout(withRobot(null))).toEqual(movementFlyout(NO_HUB));
    expect(fieldsOf(movementFlyout(NO_HUB), 'mp_follow_line_until')).toEqual({
      PORT: 'D',
      EDGE: 'LEFT',
      STOP_PORT: 'C',
    });
    expect(fieldsOf(movementFlyout(NO_HUB), 'mp_line_up')).toMatchObject({
      LEFT_PORT: 'D',
      RIGHT_PORT: 'C',
    });
    // And the hub's ports, as before.
    const moved = hintsFromKey('A=- B=color:61 C=motor:48 D=- E=motor:49 F=distance:62');
    expect(newSensorPort({ hints: moved, movement: null, robot: null }, 'color')).toBe('B');
  });

  it('gives a kind the robot lacks a port the robot leaves free, never one of its devices', () => {
    // The claw robot uses A, B (wheels), D (claw), E and F (colour): the bench's distance port E
    // and touch port F are its colour sensors, so both take C, the one port it leaves free.
    const claw = withRobot(CLAW);
    expect(newSensorPort(claw, 'distance')).toBe('C');
    expect(newSensorPort(claw, 'force')).toBe('C');
    expect(portOf(sensorsFlyout(claw), 'mp_sensor_closer')).toBe('C');
    expect(portOf(sensorsFlyout(claw), 'mp_sensor_pressed')).toBe('C');
    // A robot with only its wheels keeps the bench layout, which it leaves free.
    const rover = withRobot(ROVER);
    expect(newSensorPort(rover, 'color')).toBe('D');
    expect(newSensorPort(rover, 'distance')).toBe('E');
    expect(newSensorPort(rover, 'force')).toBe('F');
    // Nor a "set movement motors" block's wheels.
    expect(
      newSensorPort(withRobot(ROVER, { hints: NO_HINTS, movement: ['D', 'E'] }), 'color'),
    ).toBe('C');
    // One colour sensor: the second of a block with two is a free port, the pair by the hub's sides.
    const one = withRobot(ONE_EACH);
    expect(defaultSecondColourPort(one, 'C')).toBe('D');
    expect(fieldsOf(movementFlyout(one), 'mp_line_up')).toMatchObject({
      LEFT_PORT: 'D',
      RIGHT_PORT: 'C',
    });
    // Every port used: the bench layout's, as without a robot.
    const full: RobotProfile = {
      ...CLAW,
      motors: [
        { port: 'C', name: 'arm' },
        { port: 'D', name: 'claw' },
      ],
    };
    expect(newSensorPort(withRobot(full), 'distance')).toBe('E');
  });

  it('prefers the robot’s sensor to the hub’s, and the hub’s for a kind the robot lacks', () => {
    // The hub sees a colour sensor on C and a distance sensor on A.
    const hints = hintsFromKey(
      'A=distance:62 B=motor:49 C=color:61 D=motor:48 E=color:61 F=color:61',
    );
    const state: SimpleToolboxState = { hints, movement: null, robot: CLAW };
    expect(newSensorPort(state, 'color')).toBe('F');
    expect(newSensorPort(state, 'distance')).toBe('A');
    // The second colour sensor is the robot's other one, not the hub's C.
    expect(defaultSecondColourPort(state, 'F')).toBe('E');
  });
});

describe('a new sensor’s set-up block (the detailed blocks) takes the robot’s port', () => {
  const EMPTY: ToolboxState = {
    devices: [],
    variableNames: { Motor: [], ColorSensor: [], UltrasonicSensor: [], ForceSensor: [] },
    hasSetupBlock: true,
  };
  const setupPort = (state: ToolboxState, type: string) =>
    portOf(setupFlyout(state), type) as string | undefined;

  it('takes the robot’s next sensor that is not set up yet, else a port it leaves free', () => {
    expect(newSetupPort('ColorSensor', [], CLAW)).toBe('F');
    expect(newSetupPort('ColorSensor', ['F'], CLAW)).toBe('E');
    expect(newSetupPort('ColorSensor', ['F', 'E'], CLAW)).toBe('C');
    expect(newSetupPort('UltrasonicSensor', [], CLAW)).toBe('C');
    expect(newSetupPort('UltrasonicSensor', [], ONE_EACH)).toBe('F');
    expect(newSetupPort('ForceSensor', [], ONE_EACH)).toBe('E');
    // A motor takes the robot's claw since the amendment "new motor blocks take the robot's
    // ports" (./motor-ports.test.ts).
    expect(newSetupPort('Motor', [], CLAW)).toBe('D');
    // No robot: the bench layout, as before.
    expect(newSetupPort('ColorSensor', [], null)).toBe('D');
    expect(newSetupPort('UltrasonicSensor', [], null)).toBe('E');
  });

  it('shows it in the Setup category', () => {
    const claw: ToolboxState = { ...EMPTY, robot: CLAW };
    expect(setupPort(claw, 'mp_setup_color_sensor')).toBe('F');
    expect(setupPort(claw, 'mp_setup_ultrasonic_sensor')).toBe('C');
    expect(setupPort(claw, 'mp_setup_motor')).toBe('D');
    const set: ToolboxState = {
      ...claw,
      devices: [{ type: 'ColorSensor', variableId: 'v', name: 'colour sensor', port: 'F' }],
    };
    expect(setupPort(set, 'mp_setup_color_sensor')).toBe('E');
    expect(setupFlyout({ ...EMPTY, robot: null })).toEqual(setupFlyout(EMPTY));
    expect(setupPort(EMPTY, 'mp_setup_color_sensor')).toBe('D');
  });
});

// ---------------------------------------------------------------------------------------------
// Blocks that are not added from the toolbox keep their ports
// ---------------------------------------------------------------------------------------------

type State = Record<string, unknown>;

/**
 * "when the program starts", then a colour block on D and "line up" on E (left) and F (right):
 * none is the port a new block would take on the claw robot (F, and F left with E right).
 */
const KEPT_PROGRAM: State = {
  type: 'mp_program',
  x: 0,
  y: 0,
  next: {
    block: {
      type: 'mp_wait_until',
      inputs: {
        CONDITION: { block: { type: 'mp_sensor_color_is', fields: { PORT: 'D', COLOR: 'RED' } } },
      },
      next: {
        block: {
          type: 'mp_line_up',
          fields: { DIRECTION: 'FORWARD', LEFT_PORT: 'E', RIGHT_PORT: 'F' },
          next: { block: { type: 'mp_move_stop' } },
        },
      },
    },
  },
};
const KEPT_TABS = [
  { name: 'main', workspace: { blocks: { languageVersion: 0, blocks: [KEPT_PROGRAM] } } },
];

/** Every sensor port a workspace's blocks name, by block type and field, sorted. */
function sensorPorts(workspace: Blockly.Workspace): string[] {
  return workspace
    .getAllBlocks(false)
    .flatMap((block) =>
      ['PORT', 'LEFT_PORT', 'RIGHT_PORT', 'STOP_PORT']
        .filter((name) => block.getField(name))
        .map((name) => `${block.type}.${name}=${String(block.getFieldValue(name))}`),
    )
    .sort();
}
const KEPT_PORTS = [
  'mp_line_up.LEFT_PORT=E',
  'mp_line_up.RIGHT_PORT=F',
  'mp_sensor_color_is.PORT=D',
];

const workspaces: Blockly.Workspace[] = [];
function program(): ProgramTab[] {
  const workspace = new Blockly.Workspace();
  workspaces.push(workspace);
  const tabs: ProgramTab[] = [{ id: MAIN_TAB_ID, name: 'main', workspace }];
  linkTab(workspace, () => tabs, null);
  loadWorkspace(workspace, KEPT_TABS[0]!.workspace);
  return tabs;
}
afterEach(() => {
  for (const workspace of workspaces.splice(0)) workspace.dispose();
});
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('blocks that are not added from the toolbox keep their ports', () => {
  it('when a program for the claw robot is opened (and upgraded), and in its Python', () => {
    const tabs = program();
    expect(sensorPorts(tabs[0]!.workspace)).toEqual(KEPT_PORTS);
    // The Python names the blocks' own ports, D, E and F, and only the wheels come from the robot.
    const python = generateSaved(KEPT_TABS, CLAW)
      .files.map((file) => file.code)
      .join('\n');
    for (const line of [
      'COLOUR_SENSOR_D_PORT = Port.D',
      'COLOUR_SENSOR_E_PORT = Port.E',
      'COLOUR_SENSOR_F_PORT = Port.F',
      'LEFT_WHEEL_PORT = Port.B',
      'RIGHT_WHEEL_PORT = Port.A',
    ]) {
      expect(python).toContain(line);
    }
    expect(python).toBe(
      generateTabs(tabs, { robot: CLAW })
        .files.map((file) => file.code)
        .join('\n'),
    );
  });

  it('when a block is copied and pasted (Blockly’s copy is the block’s saved state)', () => {
    const tabs = program();
    const other = new Blockly.Workspace();
    workspaces.push(other);
    for (const block of tabs[0]!.workspace.getTopBlocks(false)) {
      Blockly.serialization.blocks.append(Blockly.serialization.blocks.save(block)!, other);
    }
    expect(sensorPorts(other)).toEqual(KEPT_PORTS);
  });

  it('when deleting a block is undone, and redone', async () => {
    const tabs = program();
    const workspace = tabs[0]!.workspace;
    await settle();
    workspace.clearUndo();
    workspace.getBlocksByType('mp_line_up', false)[0]!.dispose(true);
    await settle();
    expect(sensorPorts(workspace)).toEqual(['mp_sensor_color_is.PORT=D']);
    workspace.undo(false);
    await settle();
    expect(sensorPorts(workspace)).toEqual(KEPT_PORTS);
    workspace.undo(true);
    await settle();
    workspace.undo(false);
    await settle();
    expect(sensorPorts(workspace)).toEqual(KEPT_PORTS);
  });

  it('when its Python is read back into blocks', () => {
    const tabs = program();
    const edit = pythonForEditing(tabs, MAIN_TAB_ID, { robot: CLAW });
    const read = readTabPython(tabs, MAIN_TAB_ID, edit.text);
    expect(read.problems).toEqual([]);
    const back = new Blockly.Workspace();
    workspaces.push(back);
    Blockly.serialization.workspaces.load(read.state!, back);
    expect(sensorPorts(back)).toEqual(KEPT_PORTS);
  });

  it('when the Mats page’s Path tab hands its moves over', () => {
    const state = stepsToBlocks([
      { kind: 'untilLine', port: 'D', target: 'LINE', backward: false },
      { kind: 'lineUp', leftPort: 'E', rightPort: 'F', backward: false },
    ]);
    expect(JSON.stringify(state)).toContain('"PORT":"D"');
    expect(state).toMatchObject({
      next: { block: { fields: { LEFT_PORT: 'E', RIGHT_PORT: 'F' } } },
    });
  });
});

describe('only the toolbox chooses a port from the robot', () => {
  /** Every TypeScript source under src/, tests left out. */
  function sources(dir: string): string[] {
    return readdirSync(dir).flatMap((name) => {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) return sources(path);
      return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
    });
  }

  it('is used by the toolbox’s flyouts alone, not by opening, pasting, Python or a hand-over', () => {
    const root = join(process.cwd(), 'src');
    const users = sources(root)
      .filter((path) =>
        /\b(robotSensorPorts|newSensorPort|newSetupPort)\b/.test(readFileSync(path, 'utf8')),
      )
      .map((path) => relative(root, path).replaceAll('\\', '/'))
      .sort();
    expect(users).toEqual([
      'lib/blocks/program-robot.ts',
      'lib/blocks/simple-toolbox.ts',
      'lib/blocks/toolbox.ts',
    ]);
  });
});
