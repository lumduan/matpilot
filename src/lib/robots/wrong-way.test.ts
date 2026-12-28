import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { compilePython } from '../pybricks/compiler';
import { newRobot, type RobotProfile } from './profile';
import { drivePutRight, wayProgram, type Turned, type Went } from './wrong-way';

type Drive = RobotProfile['drive'];

/**
 * What a robot wired as `real` does with a program made from `told`: each wheel's own turn, forward
 * or back, from its port and its motor's positive direction, then the robot's.
 */
function watch(real: Drive, told: Drive): { went: Went; turned: Turned | null } {
  // +1 where the program's positive direction for that motor drives the wheel forward.
  const sign = (port: string) => {
    const toldSide = port === told.left ? 'left' : 'right';
    const realSide = port === real.left ? 'left' : 'right';
    return (told.mirrored === toldSide) === (real.mirrored === realSide) ? 1 : -1;
  };
  // Forward: both motors positive. Right: the program's left motor positive, its right one negative.
  const wheel = (port: string, turn: boolean) =>
    sign(port) * (turn && port === told.right ? -1 : 1);
  const forward = [wheel(real.left, false), wheel(real.right, false)];
  const turn = [wheel(real.left, true), wheel(real.right, true)];
  return {
    went: forward[0] !== forward[1] ? 'round' : forward[0]! > 0 ? 'forward' : 'backward',
    turned: turn[0] === turn[1] ? null : turn[0]! > 0 ? 'right' : 'left',
  };
}

const real: Drive = { ...newRobot().drive, left: 'B', right: 'A', mirrored: 'left' };

describe('a robot that drives the wrong way', () => {
  const told: Drive[] = [
    real,
    { ...real, left: 'A', right: 'B' },
    { ...real, mirrored: 'right' },
    { ...real, left: 'A', right: 'B', mirrored: 'right' },
  ];

  it('is put right from what it did, however it is wired', () => {
    const seen = told.map((each) => {
      const { went, turned } = watch(real, each);
      expect(went).not.toBe('round');
      expect(drivePutRight(each, went as 'forward' | 'backward', turned!)).toEqual(real);
      return `${went} ${turned}`;
    });
    // Each of the four looks different, so the two questions are enough.
    expect(seen).toEqual(['forward right', 'backward right', 'backward left', 'forward left']);
  });

  it('keeps the motor type', () => {
    const large: Drive = { ...real, motor: 'spike-large' };
    expect(drivePutRight(large, 'backward', 'left').motor).toBe('spike-large');
  });
});

describe('its two moves', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', undefined);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('go forward, wait and turn right, and compile', async () => {
    const source = wayProgram({ ...newRobot(), drive: real });
    expect(source).toContain('LEFT_MOTOR_PORT = Port.B');
    expect(source.indexOf('straight(DISTANCE_MM)')).toBeLessThan(
      source.indexOf('turn(TURN_DEGREES)'),
    );
    const outcome = await compilePython(source);
    expect(outcome.ok, outcome.ok ? '' : outcome.error.message).toBe(true);
  });
});
