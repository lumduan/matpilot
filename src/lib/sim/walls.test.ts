import { loadMicroPython } from '@micropython/micropython-webassembly-pyscript';
import { describe, expect, it } from 'vitest';
import { runProgram, type LoadMicroPython } from './runner';

const load = loadMicroPython as unknown as LoadMicroPython;

/** Both wheels pushed with dc() for `ms`, then braked (as "square up on the wall" does). */
const push = (duty: number, ms: number) => `from pybricks.parameters import Direction, Port
from pybricks.pupdevices import Motor
from pybricks.robotics import DriveBase
from pybricks.tools import wait

left = Motor(Port.A, positive_direction=Direction.COUNTERCLOCKWISE)
right = Motor(Port.B)
robot = DriveBase(left, right, 56, 112)
left.dc(${duty})
right.dc(${duty})
wait(${ms})
left.brake()
right.brake()
robot.reset()
`;

// A robot 160 mm wide, its back 70 mm behind the axle and its front 130 mm ahead.
const OUTLINE = { minX: -70, maxX: 130, minY: -80, maxY: 80 };

async function run(
  start: { xMm: number; yMm: number; headingDeg: number },
  code: string,
  walls = true,
) {
  return runProgram(load, {
    files: [{ name: 'main.py', code }],
    robot: {
      wheelDiameterMm: 56,
      trackMm: 112,
      left: 'A',
      right: 'B',
      mirrored: 'left',
      motorTopSpeedDegS: 1000,
      outline: OUTLINE,
    },
    start,
    timeLimitMs: 10_000,
    driveSpeed: null,
    sensors: [],
    mat: { widthMm: 2000, heightMm: 1000, pixels: null, objects: [], walls },
  });
}

describe('the mat’s walls in a run (ADR 0021, 14a)', () => {
  it('stop a robot backing into the bottom wall, which turns flat against it', async () => {
    // Facing up but turned 20° left: its back meets the bottom wall at a slant.
    const result = await run({ xMm: 600, yMm: 150, headingDeg: 110 }, push(-40, 1500));
    expect(result.end).toEqual({ reason: 'finished' });
    const end = result.frames.at(-1)!.pose;
    expect(end.headingDeg).toBeCloseTo(90, 0);
    // Its back lies on the wall: the axle 70 mm from it.
    expect(end.yMm).toBeCloseTo(70, 0);
    expect(result.wallContacts.map((each) => each.wall)).toEqual(['bottom']);
  });

  it('stop a robot driving straight into a wall, without turning it', async () => {
    const result = await run({ xMm: 1800, yMm: 500, headingDeg: 0 }, push(40, 1500));
    const end = result.frames.at(-1)!.pose;
    expect(end.xMm).toBeCloseTo(2000 - 130, 0);
    expect(end.headingDeg).toBeCloseTo(0, 1);
    expect(result.wallContacts[0]?.wall).toBe('right');
  });

  it('let it slide along a wall it only grazes, and pass through when the mat has none', async () => {
    // Driving along the bottom wall, turned 5° into it: it slides, staying on the mat.
    const grazing = await run({ xMm: 400, yMm: 82, headingDeg: -5 }, push(40, 1200));
    const along = grazing.frames.at(-1)!.pose;
    // 40 % of 1000 °/s with 56 mm wheels is about 195 mm/s: some 210 mm in 1.2 s.
    expect(along.xMm).toBeGreaterThan(580);
    expect(along.yMm).toBeGreaterThan(70);
    const none = await run({ xMm: 600, yMm: 150, headingDeg: 110 }, push(-40, 1500), false);
    expect(none.frames.at(-1)!.pose.yMm).toBeLessThan(0);
    expect(none.wallContacts).toEqual([]);
  });
});
