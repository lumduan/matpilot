/**
 * "Move these blocks to …'s ports?" (ADR 0016, amendment of 2026-12-19): every kind of port field
 * is read and moved, in every tab, as one change that one Undo in a tab takes back.
 */
import type * as Blockly from 'blockly/core';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { generateTabs } from './generator';
import { motorsState } from './more-motors';
import { blockPortUses, blockPorts, moveProgramPorts } from './port-fields';
import { blockPortMoves, robotPortMoves } from './program-robot';
import { registerBlocks } from './register';
import { disposeOpened, num, openProgram, type State } from './test-programs';
import { newRobot, type RobotProfile } from '../robots/profile';

/** The maintainer's claw robot: wheels B (left) and A, the claw's "Motor 1" D, colour F and E. */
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
/** The Learn course's claw robot: wheels B and A, the claw E, colour C (left) and D (right). */
const COURSE: RobotProfile = {
  ...newRobot('Example – claw robot'),
  id: 'r-course',
  drive: { left: 'B', right: 'A', mirrored: 'left', motor: 'spike-large' },
  motors: [{ port: 'E', name: 'claw' }],
  sensors: [
    { type: 'color', port: 'C', xMm: 60, yMm: 16, facing: 'down' },
    { type: 'color', port: 'D', xMm: 60, yMm: -16, facing: 'down' },
  ],
};

/** A program for the claw robot with every kind of port field. */
const PROGRAM: State[] = [
  { type: 'mp_move_motors', fields: { PORTS: 'BA' } },
  {
    ...motorsState(
      'mp_motor_run_for',
      [
        { port: 'D', reverse: false },
        { port: 'A', reverse: true },
      ],
      true,
    ),
    fields: {
      PORT: 'D',
      DIRECTION: 'CLOCKWISE',
      UNIT: 'ROTATIONS',
      PORT1: 'A',
      DIRECTION1: 'COUNTERCLOCKWISE',
    },
    inputs: { AMOUNT: num(1) },
  },
  {
    type: 'mp_wait_until',
    inputs: {
      CONDITION: { block: { type: 'mp_sensor_color_is', fields: { PORT: 'F', COLOR: 'RED' } } },
    },
  },
  { type: 'mp_line_up', fields: { DIRECTION: 'FORWARD', LEFT_PORT: 'F', RIGHT_PORT: 'E' } },
];
/** A second tab: the claw, and the Controller's motors. */
const OTHER_TAB: State[] = [
  { type: 'mp_motor_stop_simple', x: 0, y: 0, fields: { PORT: 'D' } },
  { type: 'mp_ctrl_motor', x: 0, y: 200, fields: { SOURCE: 'A_B', MOTORS: 'D+A-' } },
];

/** The detailed blocks: the claw's motor set up on D, a colour sensor on F. */
const DETAILED: State = {
  type: 'mp_setup',
  x: 400,
  y: 0,
  inputs: {
    DEVICES: {
      block: {
        type: 'mp_setup_motor',
        fields: { VAR: { id: 'v-claw' }, PORT: 'D' },
        next: {
          block: { type: 'mp_setup_color_sensor', fields: { VAR: { id: 'v-eye' }, PORT: 'F' } },
        },
      },
    },
  },
};

/** Every block's ports, as "type=ports", in the workspace's order. */
const portsIn = (workspace: Blockly.Workspace) =>
  workspace
    .getAllBlocks(true)
    .map((block) => `${block.type}=${blockPorts(block).join('')}`)
    .filter((entry) => !entry.endsWith('='));

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

beforeAll(() => registerBlocks());
afterEach(() => disposeOpened());

describe('the ports a block names', () => {
  it('reads a port, two wheels, ⊕ motors, the Controller’s motors and a set-up block’s port', () => {
    const [main, other] = openProgram([
      { name: 'main', program: PROGRAM },
      { name: 'claw', blocks: OTHER_TAB },
    ]);
    expect(portsIn(main!.workspace)).toEqual([
      'mp_move_motors=BA',
      'mp_motor_run_for=DA',
      'mp_sensor_color_is=F',
      'mp_line_up=FE',
      // The "set up" block's devices (./test-programs.ts): arm C, eye D, sonar E, button F.
      'mp_setup_motor=C',
      'mp_setup_color_sensor=D',
      'mp_setup_ultrasonic_sensor=E',
      'mp_setup_force_sensor=F',
    ]);
    expect(portsIn(other!.workspace)).toEqual(['mp_motor_stop_simple=D', 'mp_ctrl_motor=AD']);
    // With the device each block wants there.
    const uses = (type: string) => blockPortUses(main!.workspace.getBlocksByType(type, false)[0]!);
    expect(uses('mp_line_up')).toEqual([
      { port: 'F', kind: 'color' },
      { port: 'E', kind: 'color' },
    ]);
    expect(uses('mp_move_motors').map((use) => use.kind)).toEqual(['motor', 'motor']);
    expect(uses('mp_setup_ultrasonic_sensor')).toEqual([{ port: 'E', kind: 'distance' }]);
    expect(uses('mp_setup_force_sensor')).toEqual([{ port: 'F', kind: 'force' }]);
  });
});

describe('moving the blocks to another robot’s ports', () => {
  it('moves every tab’s blocks by what each port is for, and one Undo in a tab puts them back', async () => {
    const tabs = openProgram([
      { name: 'main', program: PROGRAM, bare: true },
      { name: 'claw', blocks: OTHER_TAB },
    ]);
    const [main, other] = tabs.map((tab) => tab.workspace) as [
      Blockly.Workspace,
      Blockly.Workspace,
    ];
    await settle();
    main.clearUndo();
    other.clearUndo();
    const before = [portsIn(main), portsIn(other)];
    const used = [main, other].flatMap((workspace) =>
      workspace.getAllBlocks(false).flatMap(blockPortUses),
    );
    // Claw robot → course robot: the claw D → E, left colour F → C, right colour E → D.
    const moves = blockPortMoves(robotPortMoves(CLAW, COURSE), used);
    expect(moves.map((move) => `${move.from}→${move.to}`)).toEqual(['D→E', 'E→D', 'F→C']);
    const changed = moveProgramPorts(
      [main, other],
      new Map(moves.map((move) => [move.from, move.to])),
    );
    expect(changed).toBe(5);
    expect(portsIn(main)).toEqual([
      // The wheels are the same on both robots; the ⊕ motor on A (a wheel) stays.
      'mp_move_motors=BA',
      'mp_motor_run_for=EA',
      'mp_sensor_color_is=C',
      'mp_line_up=CD',
    ]);
    expect(portsIn(other)).toEqual(['mp_motor_stop_simple=E', 'mp_ctrl_motor=AE']);
    // The ⊕ motor's direction and the Controller motor's ↻ stay with their motors.
    const runFor = main.getBlocksByType('mp_motor_run_for', false)[0]!;
    expect(runFor.getFieldValue('DIRECTION1')).toBe('COUNTERCLOCKWISE');
    expect(other.getBlocksByType('mp_ctrl_motor', false)[0]!.getFieldValue('MOTORS')).toBe('A-E+');
    // The Python for the course robot names the new ports.
    const python = generateTabs(tabs, { robot: COURSE })
      .files.map((file) => file.code)
      .join('\n');
    expect(python).toContain('Port.C');
    expect(python).not.toContain('Port.F');
    await settle();
    // One Undo in each tab.
    main.undo(false);
    await settle();
    expect(portsIn(main)).toEqual(before[0]);
    other.undo(false);
    await settle();
    expect(portsIn(other)).toEqual(before[1]);
    expect(main.getUndoStack()).toEqual([]);
    expect(other.getUndoStack()).toEqual([]);
  });

  it('moves a detailed "set up" block, never onto a port another block keeps', () => {
    // The claw set up on D and a colour sensor on F, with a colour block on C: the claw D → E
    // moves, but F → C would put the colour sensor on C beside the block that keeps C, so it stays.
    const [main] = openProgram([
      {
        name: 'main',
        bare: true,
        program: [
          {
            type: 'mp_wait_until',
            inputs: {
              CONDITION: {
                block: { type: 'mp_sensor_color_is', fields: { PORT: 'C', COLOR: 'RED' } },
              },
            },
          },
        ],
        blocks: [DETAILED],
        variables: [
          { name: 'claw', id: 'v-claw', type: 'Motor' },
          { name: 'eye', id: 'v-eye', type: 'ColorSensor' },
        ],
      },
    ]);
    const workspace = main!.workspace;
    const moves = blockPortMoves(
      robotPortMoves(CLAW, COURSE),
      workspace.getAllBlocks(false).flatMap(blockPortUses),
    );
    expect(moves.map((move) => `${move.from}→${move.to}`)).toEqual(['D→E']);
    moveProgramPorts([workspace], new Map(moves.map((move) => [move.from, move.to])));
    expect(portsIn(workspace)).toEqual([
      'mp_sensor_color_is=C',
      'mp_setup_motor=E',
      'mp_setup_color_sensor=F',
    ]);
  });

  it('changes nothing without a move', () => {
    const [main] = openProgram([{ name: 'main', program: PROGRAM, bare: true }]);
    const before = portsIn(main!.workspace);
    expect(moveProgramPorts([main!.workspace], new Map())).toBe(0);
    expect(moveProgramPorts([main!.workspace], new Map([['C', 'F']]))).toBe(0);
    expect(portsIn(main!.workspace)).toEqual(before);
  });
});
