import { describe, expect, it } from 'vitest';
import type { ProgramDrive } from './generator';
import type { HardwareUse } from './hardware';
import {
  asksBeforeRun,
  blockPortMoves,
  newProgramRobot,
  portsSummary,
  robotChoices,
  robotPortMoves,
  robotPorts,
  robotRoles,
  robotSensorPorts,
  type PortMove,
  type PortUse,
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

/**
 * The Learn course's claw robot, as the Robots page's example: wheels B and A, the claw E, colour
 * C (left) and D (right), the parking sensor F.
 */
const course: RobotProfile = {
  ...newRobot('Example – claw robot'),
  id: 'r-course',
  drive: { left: 'B', right: 'A', mirrored: 'left', motor: 'spike-large' },
  motors: [{ port: 'E', name: 'claw' }],
  sensors: [
    { type: 'color', port: 'C', xMm: 60, yMm: 16, facing: 'down' },
    { type: 'color', port: 'D', xMm: 60, yMm: -16, facing: 'down' },
    { type: 'distance', port: 'F', xMm: -90, yMm: 0, facing: 'backward' },
  ],
};
/** A robot wired left C, right D, with nothing else. */
const wired: RobotProfile = {
  ...rover,
  id: 'r-wired',
  drive: { ...rover.drive, left: 'C', right: 'D' },
};
/** Moves as "from→to", for short expectations. */
const arrows = (moves: readonly PortMove[]) => moves.map((move) => `${move.from}→${move.to}`);
/** A block's port, and the device it wants there. */
const motor = (port: PortUse['port']): PortUse => ({ port, kind: 'motor' });
const colour = (port: PortUse['port']): PortUse => ({ port, kind: 'color' });

describe('what each of a robot’s ports is for (the amendment of 2026-12-19)', () => {
  it('names the wheels, the other motors and the sensors, left and right of two', () => {
    expect(Object.fromEntries(robotRoles(claw))).toEqual({
      B: { kind: 'wheel', side: 'left' },
      A: { kind: 'wheel', side: 'right' },
      D: { kind: 'motor', name: 'Motor 1' },
      F: { kind: 'color', side: 'left' },
      E: { kind: 'color', side: 'right' },
    });
    expect(robotRoles(course).get('F')).toEqual({ kind: 'distance', side: null });
    expect(robotRoles(course).get('E')).toEqual({ kind: 'motor', name: 'claw' });
  });

  it('has no side for one sensor or for sensors level with each other; a middle of three', () => {
    const three: RobotProfile = {
      ...newRobot('Three'),
      sensors: [
        { type: 'color', port: 'C', xMm: 60, yMm: 20, facing: 'down' },
        { type: 'color', port: 'D', xMm: 60, yMm: 0, facing: 'down' },
        { type: 'color', port: 'E', xMm: 60, yMm: -20, facing: 'down' },
        { type: 'distance', port: 'F', xMm: 90, yMm: 0, facing: 'forward' },
      ],
    };
    expect([...robotRoles(three)].slice(2)).toEqual([
      ['C', { kind: 'color', side: 'left' }],
      ['D', { kind: 'color', side: 'middle' }],
      ['E', { kind: 'color', side: 'right' }],
      ['F', { kind: 'distance', side: null }],
    ]);
    const level: RobotProfile = {
      ...newRobot('Level'),
      sensors: [
        { type: 'color', port: 'C', xMm: 60, yMm: 0, facing: 'down' },
        { type: 'color', port: 'D', xMm: -60, yMm: 0, facing: 'down' },
      ],
    };
    expect(robotRoles(level).get('C')).toEqual({ kind: 'color', side: null });
    expect(robotRoles(level).get('D')).toEqual({ kind: 'color', side: null });
  });
});

describe('moving blocks to another robot’s ports (the amendment of 2026-12-19)', () => {
  it('moves each port to the new robot’s port for the same thing', () => {
    // The maintainer's claw robot to the course's: the claw D → E, left colour F → C, right E → D;
    // the wheels stay B and A; the course robot's distance sensor has no counterpart.
    const moves = robotPortMoves(claw, course);
    expect(arrows(moves)).toEqual(['D→E', 'E→D', 'F→C']);
    expect(moves.map((move) => move.role)).toEqual([
      { kind: 'motor', name: 'Motor 1' },
      { kind: 'color', side: 'right' },
      { kind: 'color', side: 'left' },
    ]);
    // And back.
    expect(arrows(robotPortMoves(course, claw))).toEqual(['C→F', 'D→E', 'E→D']);
  });

  it('moves the wheels by side, and leaves out a device the new robot lacks', () => {
    // Rover: wheels left A, right B, nothing else. The claw robot's are left B, right A.
    expect(arrows(robotPortMoves(claw, rover))).toEqual(['A→B', 'B→A']);
    expect(arrows(robotPortMoves(claw, wired))).toEqual(['A→D', 'B→C']);
  });

  it('moves sensors only when both robots have as many, with a known left and right', () => {
    const one: RobotProfile = {
      ...rover,
      id: 'r-one',
      sensors: [{ type: 'color', port: 'C', xMm: 60, yMm: 0, facing: 'down' }],
    };
    // Two colour sensors and one: which of the two is the one is not known.
    expect(arrows(robotPortMoves(claw, one))).toEqual(['A→B', 'B→A']);
    // One and one: the one.
    const other = { ...one, sensors: [{ ...one.sensors[0]!, port: 'F' as const }] };
    expect(arrows(robotPortMoves(one, other))).toEqual(['C→F']);
    // Two level with each other: neither is the left one.
    const level: RobotProfile = {
      ...rover,
      id: 'r-level',
      sensors: [
        { type: 'color', port: 'C', xMm: 60, yMm: 0, facing: 'down' },
        { type: 'color', port: 'D', xMm: -60, yMm: 0, facing: 'down' },
      ],
    };
    expect(arrows(robotPortMoves(level, claw))).toEqual(['A→B', 'B→A']);
  });

  it('pairs the other motors by name, or the one with the one', () => {
    const from: RobotProfile = {
      ...rover,
      motors: [
        { port: 'C', name: 'arm' },
        { port: 'D', name: 'Claw' },
      ],
    };
    const to: RobotProfile = {
      ...rover,
      motors: [
        { port: 'E', name: 'claw ' },
        { port: 'F', name: 'Arm' },
      ],
    };
    expect(arrows(robotPortMoves(from, to))).toEqual(['C→F', 'D→E']);
    // Two motors each, named otherwise: which is which is not known.
    const other: RobotProfile = {
      ...rover,
      motors: [
        { port: 'E', name: 'Motor 1' },
        { port: 'F', name: 'Motor 2' },
      ],
    };
    expect(robotPortMoves(from, other)).toEqual([]);
  });

  it('moves the robot’s own changed ports, after Update', () => {
    const moved: RobotProfile = { ...claw, motors: [{ port: 'C', name: 'Motor 1' }] };
    expect(arrows(robotPortMoves(claw, moved))).toEqual(['D→C']);
    expect(robotPortMoves(claw, claw)).toEqual([]);
  });

  it('moves only the ports the blocks use, and never onto a port another block keeps', () => {
    const moves = robotPortMoves(claw, course);
    // The claw's block on D and a colour block on F: both move (D → E, F → C).
    expect(arrows(blockPortMoves(moves, [motor('D'), colour('F')]))).toEqual(['D→E', 'F→C']);
    // A colour block on C, which has no move: F → C would put two of them on C, so F stays too.
    expect(blockPortMoves(moves, [colour('C'), colour('F')])).toEqual([]);
    // A chain: E → D lands on D, which moves on to E, so all of them move.
    expect(arrows(blockPortMoves(moves, [motor('D'), colour('E'), colour('F')]))).toEqual([
      'D→E',
      'E→D',
      'F→C',
    ]);
    // To Rover, the wheels swap: both move.
    expect(arrows(blockPortMoves(robotPortMoves(claw, rover), [motor('A'), motor('B')]))).toEqual([
      'A→B',
      'B→A',
    ]);
    // A motor block on A (the right wheel) and the claw on D, to a robot wired C and D: A → D
    // would land on the claw's D, which stays: nothing moves.
    expect(blockPortMoves(robotPortMoves(claw, wired), [motor('A'), motor('D')])).toEqual([]);
    expect(blockPortMoves(moves, [])).toEqual([]);
  });

  it('moves a port only when its blocks use the old robot’s device there', () => {
    const moves = robotPortMoves(claw, course);
    // A colour block on D, the claw's port, is not on the robot's device: D stays.
    expect(arrows(blockPortMoves(moves, [colour('D'), colour('F')]))).toEqual(['F→C']);
    // Nor does a port where one block of two is not (a distance block on F).
    expect(
      arrows(blockPortMoves(moves, [motor('D'), colour('F'), { port: 'F', kind: 'distance' }])),
    ).toEqual(['D→E']);
    // A program whose robot was changed without moving its blocks (or moved, then undone): its
    // blocks are on the claw robot's ports, not the course robot's, so going back to the claw
    // robot moves nothing (the claw's block on D is no colour sensor of the course robot's D).
    expect(
      blockPortMoves(robotPortMoves(course, claw), [motor('D'), colour('F'), colour('E')]),
    ).toEqual([]);
  });
});
