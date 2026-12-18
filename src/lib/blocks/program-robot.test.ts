import { describe, expect, it } from 'vitest';
import type { ProgramDrive } from './generator';
import type { HardwareUse } from './hardware';
import { asksBeforeRun, newProgramRobot, portsSummary, robotChoices } from './program-robot';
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

const use = (port: HardwareUse['port'], device: HardwareUse['device']): HardwareUse => ({
  port,
  device,
  blockId: 'b',
  tabId: 'main',
  what: 'a block',
});
const drive = (
  left: ProgramDrive['left'],
  right: ProgramDrive['right'],
  portsFrom: ProgramDrive['portsFrom'],
): ProgramDrive => ({ left, right, portsFrom, wheelsFrom: portsFrom });

describe('the ports a program uses (decision 1 of 2026-12-18)', () => {
  it('warns when there is no robot: the wheels are MatPilot’s default, A and B', () => {
    const summary = portsSummary(null, drive('A', 'B', 'default'), [
      use('A', 'Motor'),
      use('B', 'Motor'),
      use('D', 'ColorSensor'),
    ]);
    expect(summary.drive).toEqual({ left: 'A', right: 'B', from: 'default' });
    expect(summary.robotName).toBeNull();
    // The wheels are not listed again as motors; the block's own colour port is.
    expect(summary.devices).toEqual([{ kind: 'color', ports: [{ port: 'D', origin: 'blocks' }] }]);
    expect(summary.warn).toBe(true);
  });

  it('gives the robot’s wheels, and its sensors and motors where the blocks use them', () => {
    const summary = portsSummary(claw, drive('B', 'A', 'robot'), [
      use('E', 'ColorSensor'),
      use('F', 'ColorSensor'),
      use('E', 'ColorSensor'),
      use('D', 'Motor'),
      use('B', 'Motor'),
      use('A', 'Motor'),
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

  it('marks a block’s port where the robot has no such device', () => {
    const summary = portsSummary(claw, drive('B', 'A', 'robot'), [
      use('C', 'ColorSensor'),
      use('E', 'ColorSensor'),
      use('F', 'UltrasonicSensor'),
      use('C', 'ForceSensor'),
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
      use('C', 'Motor'),
      use('D', 'Motor'),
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
