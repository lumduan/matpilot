import { describe, expect, it } from 'vitest';
import type { ProgramDrive } from './generator';
import type { HardwareUse } from './hardware';
import {
  asksBeforeRun,
  newProgramRobot,
  portsSummary,
  robotChoices,
  robotPorts,
  robotSensorPorts,
} from './program-robot';
import { newRobot, type RobotProfile } from '../robots/profile';

/** The maintainer's claw robot of 2026-12-18: left wheel B, right A, claw D, colour F and E. */
const claw: RobotProfile = {
  ...newRobot('Robot 1'),
  id: 'r-claw',
  drive: { left: 'B', right: 'A', mirrored: 'left', motor: 'spike-large' },
  motors: [{ port: 'D', name: 'Motor 1' }],
  sensors: [
    { type: 'color', port: 'F', xMm: 60, yMm: 16, facing: 'down' },
    { type: 'color', port: 'E', xMm: 60, yMm: -16, facing: 'down' },
  ],
};
const rover: RobotProfile = { ...newRobot('Rover'), id: 'r-rover' };
/** A robot with a value to fix on the Robots page, which cannot be chosen for a program. */
const broken: RobotProfile = {
  ...newRobot('Broken'),
  id: 'r-broken',
  wheels: { ...newRobot().wheels, diameterMm: 0 },
};

const device = (port: HardwareUse['port'], device: HardwareUse['device']): HardwareUse => ({
  port,
  device,
  blockId: 'b',
  tabId: 'main',
  what: 'a block',
});
/** A drive base's wheel, as the generator lists it. */
const wheel = (port: HardwareUse['port'], side: 'left' | 'right'): HardwareUse => ({
  ...device(port, 'Motor'),
  wheel: side,
});
const drive = (
  left: ProgramDrive['left'],
  right: ProgramDrive['right'],
  portsFrom: ProgramDrive['portsFrom'],
): ProgramDrive => ({ left, right, portsFrom, wheelsFrom: portsFrom });

describe('the ports a program uses (decision 1 of 2026-12-18)', () => {
  it('warns when there is no robot: the wheels are MatPilot’s default, A and B', () => {
    const summary = portsSummary(null, drive('A', 'B', 'default'), [
      wheel('A', 'left'),
      wheel('B', 'right'),
      device('D', 'ColorSensor'),
    ]);
    expect(summary.drive).toEqual({ left: 'A', right: 'B', from: 'default' });
    expect(summary.robotName).toBeNull();
    // The wheels are not listed again as motors; the block's own colour port is.
    expect(summary.devices).toEqual([{ kind: 'color', ports: [{ port: 'D', origin: 'blocks' }] }]);
    expect(summary.warn).toBe(true);
  });

  it('gives the robot’s wheels, and its sensors and motors where the blocks use them', () => {
    const summary = portsSummary(claw, drive('B', 'A', 'robot'), [
      device('E', 'ColorSensor'),
      device('F', 'ColorSensor'),
      device('E', 'ColorSensor'),
      device('D', 'Motor'),
      wheel('B', 'left'),
      wheel('A', 'right'),
    ]);
    expect(summary.drive).toEqual({ left: 'B', right: 'A', from: 'robot' });
    expect(summary.robotName).toBe('Robot 1');
    expect(summary.devices).toEqual([
      {
        kind: 'color',
        ports: [
          { port: 'E', origin: 'robot' },
          { port: 'F', origin: 'robot' },
        ],
      },
      { kind: 'motor', ports: [{ port: 'D', origin: 'robot' }] },
    ]);
    expect(summary.warn).toBe(false);
  });

  it('lists a motor block on a wheel’s port when the program has no drive base', () => {
    // MatPilot's starter program turns motor A, with no movement blocks: no wheels are made.
    const summary = portsSummary(claw, drive('B', 'A', 'robot'), [device('A', 'Motor')]);
    expect(summary.devices).toEqual([{ kind: 'motor', ports: [{ port: 'A', origin: 'robot' }] }]);
    expect(summary.warn).toBe(false);
    const other = portsSummary(claw, drive('B', 'A', 'robot'), [device('C', 'Motor')]);
    expect(other.devices).toEqual([
      { kind: 'motor', ports: [{ port: 'C', origin: 'not-on-robot' }] },
    ]);
    expect(other.warn).toBe(true);
  });

  it('marks a block’s port where the robot has no such device', () => {
    const summary = portsSummary(claw, drive('B', 'A', 'robot'), [
      device('C', 'ColorSensor'),
      device('E', 'ColorSensor'),
      device('F', 'UltrasonicSensor'),
      device('C', 'ForceSensor'),
    ]);
    expect(summary.devices).toEqual([
      {
        kind: 'color',
        ports: [
          { port: 'C', origin: 'not-on-robot' },
          { port: 'E', origin: 'robot' },
        ],
      },
      { kind: 'distance', ports: [{ port: 'F', origin: 'not-on-robot' }] },
      { kind: 'force', ports: [{ port: 'C', origin: 'not-on-robot' }] },
    ]);
    expect(summary.warn).toBe(true);
  });

  it('says when “set movement motors” sets the wheels, with or without a robot', () => {
    const blocks = portsSummary(null, drive('C', 'D', 'blocks'), [
      wheel('C', 'left'),
      wheel('D', 'right'),
    ]);
    expect(blocks.drive).toEqual({ left: 'C', right: 'D', from: 'blocks' });
    expect(blocks.devices).toEqual([]);
    expect(blocks.warn).toBe(false);
    const overRobot = portsSummary(claw, drive('C', 'D', 'blocks'), []);
    expect(overRobot.drive.from).toBe('blocks');
    expect(overRobot.robotName).toBe('Robot 1');
  });

  it('gives the robot’s wheels, or the default, while the blocks are still loading', () => {
    expect(portsSummary(claw, null, []).drive).toEqual({ left: 'B', right: 'A', from: 'robot' });
    expect(portsSummary(null, null, [])).toEqual({
      drive: { left: 'A', right: 'B', from: 'default' },
      robotName: null,
      devices: [],
      warn: true,
    });
  });
});

describe('the robot a program is offered, asked about, and starts with (decisions 2 to 4)', () => {
  it('offers every robot that can be chosen, the one last opened on the Robots page first', () => {
    expect(robotChoices([rover, broken, claw], 'r-claw').map((robot) => robot.id)).toEqual([
      'r-claw',
      'r-rover',
    ]);
    expect(robotChoices([rover, claw], null).map((robot) => robot.id)).toEqual([
      'r-rover',
      'r-claw',
    ]);
    // The open robot has something to fix: the others, in their order.
    expect(robotChoices([rover, broken, claw], 'r-broken').map((robot) => robot.id)).toEqual([
      'r-rover',
      'r-claw',
    ]);
    expect(robotChoices([], null)).toEqual([]);
  });

  it('starts a new program with the robot last opened, else the first, else none', () => {
    expect(newProgramRobot([rover, claw], 'r-claw')).toBe(claw);
    expect(newProgramRobot([rover, claw], 'r-gone')).toBe(rover);
    expect(newProgramRobot([broken, claw], 'r-broken')).toBe(claw);
    expect(newProgramRobot([broken], 'r-broken')).toBeNull();
    expect(newProgramRobot([], null)).toBeNull();
  });

  it('asks before Run only when the program has no robot and the Robots page has one', () => {
    expect(asksBeforeRun(null, [claw])).toBe(true);
    expect(asksBeforeRun(claw, [claw, rover])).toBe(false);
    expect(asksBeforeRun(null, [])).toBe(false);
    // Only robots with something to fix: none could be chosen, so Run does not ask.
    expect(asksBeforeRun(null, [broken])).toBe(false);
  });
});

describe('the robot’s sensors, as new blocks take them (the amendment of 2026-12-19)', () => {
  it('lists a kind’s sensors from the robot’s left to its right', () => {
    // The claw robot: F on its left (+y), E on its right; port order would give E first.
    expect(robotSensorPorts(claw, 'color')).toEqual(['F', 'E']);
    expect(robotSensorPorts(claw, 'distance')).toEqual([]);
    expect(robotSensorPorts(rover, 'color')).toEqual([]);
  });

  it('puts sensors level with each other in port order, each port once', () => {
    const level: RobotProfile = {
      ...newRobot('Level'),
      sensors: [
        { type: 'distance', port: 'F', xMm: -80, yMm: 0, facing: 'backward' },
        { type: 'distance', port: 'C', xMm: 90, yMm: 0, facing: 'forward' },
        { type: 'force', port: 'E', xMm: 90, yMm: 0, facing: 'forward' },
        { type: 'force', port: 'E', xMm: 90, yMm: 10, facing: 'forward' },
      ],
    };
    expect(robotSensorPorts(level, 'distance')).toEqual(['C', 'F']);
    expect(robotSensorPorts(level, 'force')).toEqual(['E']);
  });

  it('lists every port the robot uses, in port order', () => {
    expect(robotPorts(claw)).toEqual(['A', 'B', 'D', 'E', 'F']);
    expect(robotPorts(rover)).toEqual(['A', 'B']);
  });
});
