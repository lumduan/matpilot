import { english } from '../i18n/phrase';
import { loadMicroPython } from '@micropython/micropython-webassembly-pyscript';
import { describe, expect, it } from 'vitest';
import {
  GYRO_SPREAD,
  TYPICAL_DRIFT,
  describeDrift,
  drawDrift,
  driftMove,
  wheelsMove,
  type DriftModel,
} from './drift';
import { Simulation, type Pose, type SimPhysics, type SimRobot } from './engine';
import { runProgram, type LoadMicroPython, type SimInput } from './runner';

/** The default robot: SPIKE motors, 56 mm wheels 112 mm apart, the left motor turned round. */
const ROBOT: SimRobot = {
  wheelDiameterMm: 56,
  trackMm: 112,
  left: 'A',
  right: 'B',
  mirrored: 'left',
  motorTopSpeedDegS: 1000,
  outline: { minX: -60, maxX: 100, minY: -80, maxY: 80 },
};

/** A robot with chosen errors (the others 0). */
const model = (errors: Partial<Pick<DriftModel, 'a' | 'b' | 'k' | 'g'>>): DriftModel => ({
  seed: 0,
  a: 0,
  b: 0,
  k: 0,
  g: 0,
  perMetreMm: 10,
  per90Deg: 2,
  measured: { perMetre: true, per90: true },
  ...errors,
});

/** As the generated Python makes them: the left motor counts counter-clockwise as forward. */
function withDrive(
  drift: DriftModel | null,
  start: Pose = { xMm: 500, yMm: 500, headingDeg: 0 },
  walls: { widthMm: number; heightMm: number } | null = null,
  physics: SimPhysics | null = null,
) {
  const sim = new Simulation(ROBOT, start, 120_000, walls, physics, drift);
  sim.addMotor('A', true);
  sim.addMotor('B', false);
  sim.addDrive('A', 'B', 56, 112, null);
  return sim;
}

/** A square: four times 300 mm and a right turn. */
function square(sim: Simulation) {
  for (let i = 0; i < 4; i += 1) {
    sim.straight(300, true);
    sim.turn(90, true);
  }
}

const load = loadMicroPython as unknown as LoadMicroPython;

const input = (main: string, drift: SimInput['drift'] = null): SimInput => ({
  files: [{ name: 'main.py', code: main }],
  robot: ROBOT,
  start: { xMm: 500, yMm: 500, headingDeg: 90 },
  timeLimitMs: 60_000,
  driveSpeed: null,
  sensors: [],
  mat: { widthMm: 1000, heightMm: 1000, pixels: null, objects: [] },
  ...(drift ? { drift } : {}),
});

const DRIVE = `from pybricks.hubs import PrimeHub
from pybricks.parameters import Direction, Port, Stop
from pybricks.pupdevices import Motor
from pybricks.robotics import DriveBase

hub = PrimeHub()
left = Motor(Port.A, positive_direction=Direction.COUNTERCLOCKWISE)
right = Motor(Port.B)
robot = DriveBase(left, right, 56, 112)
`;

const printed = (result: Awaited<ReturnType<typeof runProgram>>) =>
  result.events.filter((event) => event.kind === 'print').map((event) => event.text);

describe('the robot a seed draws', () => {
  it('is the same robot for the same seed, and another for another seed', () => {
    const drift = { perMetreMm: 12, per90Deg: 3 };
    expect(drawDrift({ seed: 42, ...drift })).toEqual(drawDrift({ seed: 42, ...drift }));
    expect(drawDrift({ seed: 43, ...drift }).a).not.toBe(drawDrift({ seed: 42, ...drift }).a);
    const robot = drawDrift({ seed: 42, ...drift });
    expect(robot.measured).toEqual({ perMetre: true, per90: true });
    expect(robot.perMetreMm).toBe(12);
  });

  it('uses the typical drift where the robot’s was not measured, and says so', () => {
    const robot = drawDrift({ seed: 7, perMetreMm: null, per90Deg: 4 });
    expect(robot.perMetreMm).toBe(TYPICAL_DRIFT.perMetreMm);
    expect(robot.per90Deg).toBe(4);
    expect(robot.measured).toEqual({ perMetre: false, per90: true });
  });

  it('draws its errors with the spreads of how sure, and a gyro about 1° per turn off', () => {
    const many = Array.from({ length: 2000 }, (_, seed) =>
      drawDrift({ seed, perMetreMm: 10, per90Deg: 2 }),
    );
    const spread = (values: number[]) => Math.sqrt(values.reduce((s, v) => s + v * v, 0) / 2000);
    expect(spread(many.map((r) => r.a))).toBeCloseTo(10 / 1000, 3);
    expect(spread(many.map((r) => r.b)) / (2 / 90)).toBeCloseTo(1, 1);
    expect(spread(many.map((r) => r.k)) / (2 * 10e-6)).toBeCloseTo(1, 1);
    expect(spread(many.map((r) => r.g)) / GYRO_SPREAD).toBeCloseTo(1, 1);
  });

  it('turns what the wheels did into what the robot did, and back', () => {
    const robot = model({ a: 0.02, b: -0.03, k: 3e-5 });
    expect(driftMove(null, 5, 0.01)).toEqual({ forward: 5, turn: 0.01 });
    const moved = driftMove(robot, -5, 0.01);
    expect(moved.forward).toBeCloseTo(-5.1, 12);
    expect(moved.turn).toBeCloseTo(0.01 * 0.97 + 3e-5 * 5, 12);
    const back = wheelsMove(robot, moved.forward, moved.turn);
    expect(back.forward).toBeCloseTo(-5, 12);
    expect(back.turn).toBeCloseTo(0.01, 12);
  });

  it('is described in words for the page', () => {
    const words = describeDrift(model({ a: 0.012, b: -0.0044, k: 2e-5, g: 0.003 })).map(english);
    expect(words).toEqual([
      'Each metre, it drives 12 mm further than its wheels say.',
      'Each 90° turn, it turns 0.4° less than its wheels say.',
      'After 1 metre straight, it ends about 10.0 mm to the left.',
      'Each full turn, its gyro reads 1.1° more than it really turned.',
    ]);
  });
});

describe('a run that drives like a real robot', () => {
  it('is exact without a model, and with a model of no errors', () => {
    const exact = withDrive(null);
    const none = withDrive(model({}));
    square(exact);
    square(none);
    expect(none.frames).toEqual(exact.frames);
    expect(exact.currentPose.xMm).toBeCloseTo(500, 6);
    expect(exact.currentPose.yMm).toBeCloseTo(500, 6);
  });

  it('drives 1000 mm off by a forward and creeps sideways, while its wheels say 1000 mm', () => {
    const robot = model({ a: 0.015, k: 2e-5 });
    const sim = withDrive(robot);
    sim.straight(1000, true);
    const exact = withDrive(null);
    exact.straight(1000, true);
    // Forward (1 + a) × 1000; to the left about (1 + a) × k × 1000² / 2, turned k × 1000 rad.
    expect(sim.currentPose.xMm - 500).toBeCloseTo(1015, 0);
    expect(sim.currentPose.yMm - 500).toBeCloseTo(1.015 * 2e-5 * 500_000, 0);
    expect(sim.currentPose.headingDeg).toBeCloseTo((2e-5 * 1000 * 180) / Math.PI, 6);
    // What the robot measures keeps to its wheels: the same as the exact robot's.
    expect(sim.driveDistance()).toBeCloseTo(1000, 6);
    expect(sim.driveAngle()).toBeCloseTo(0, 6);
    expect(sim.motorAngle('B')).toBeCloseTo(exact.motorAngle('B'), 6);
    expect(sim.time).toBe(exact.time);
  });

  it('turns (1 + b) as far as its wheels say, and its gyro reads (1 + g) of that', () => {
    const sim = withDrive(model({ b: 0.03, g: 0.01 }));
    sim.turn(90, true);
    expect(sim.currentPose.headingDeg).toBeCloseTo(-90 * 1.03, 6);
    expect(sim.driveAngle()).toBeCloseTo(90, 6);
    expect(sim.gyroHeading()).toBeCloseTo(90 * 1.03 * 1.01, 6);
  });

  it('keeps its heading far better with the gyro: after four 90° turns it is about g off, not b', () => {
    // Its creep turns it clockwise, as its turns' error does, so the two add up.
    const robot = model({ a: 0.01, b: 2 / 90, k: -2e-5, g: GYRO_SPREAD });
    const wheels = withDrive(robot);
    square(wheels);
    const gyro = withDrive(robot);
    gyro.useGyro(true);
    square(gyro);
    // Back where it started, facing the same way, had it been exact.
    const headingOff = (sim: Simulation) => Math.abs(sim.currentPose.headingDeg + 360);
    const endOff = (sim: Simulation) =>
      Math.hypot(sim.currentPose.xMm - 500, sim.currentPose.yMm - 500);
    // Wheels: 4 × 2° of turns and about 1.4° of creep; gyro: 360° × g / (1 + g), about 1°.
    expect(headingOff(wheels)).toBeGreaterThan(8);
    expect(headingOff(gyro)).toBeCloseTo(360 - 360 / (1 + GYRO_SPREAD), 6);
    expect(headingOff(gyro)).toBeLessThan(headingOff(wheels) / 5);
    expect(endOff(gyro)).toBeLessThan(endOff(wheels) / 2);
    // Its turns end where the gyro says.
    expect(gyro.gyroHeading()).toBeCloseTo(360, 6);
    expect(gyro.driveAngle()).toBeCloseTo(gyro.gyroHeading(), 9);
    expect(wheels.driveAngle()).toBeCloseTo(360, 6);
  });

  it('holds the gyro’s heading on a straight line, so it does not creep', () => {
    const sim = withDrive(model({ a: 0.01, k: 5e-5 }));
    sim.useGyro(true);
    sim.straight(1000, true);
    expect(sim.currentPose.headingDeg).toBeCloseTo(0, 6);
    expect(sim.currentPose.yMm).toBeCloseTo(500, 3);
    expect(sim.currentPose.xMm).toBeCloseTo(1510, 3);
    sim.driveForever(150, 0);
    sim.wait(2000);
    expect(sim.currentPose.headingDeg).toBeCloseTo(0, 6);
  });

  it('with the gyro in an exact run, drives as without it, even squaring up on a wall', () => {
    for (const physics of [null, { fixed: [], pushable: null }]) {
      const walls = { widthMm: 1000, heightMm: 1000 };
      const start = { xMm: 500, yMm: 700, headingDeg: 80 };
      const plain = withDrive(null, start, walls, physics);
      const gyro = withDrive(null, start, walls, physics);
      gyro.useGyro(true);
      for (const sim of [plain, gyro]) {
        // Into the top wall at 80°, where it turns flat (a move that cannot reach its distance
        // would wait there, with physics); back off, turn and drive on.
        sim.driveForever(150, 0);
        sim.wait(3000);
        sim.stopDrive();
        sim.straight(-150, true);
        sim.turn(-45, true);
        sim.straight(100, true);
      }
      expect(plain.currentPose.headingDeg).toBeCloseTo(135, 1);
      expect(gyro.time).toBe(plain.time);
      expect(gyro.currentPose.xMm).toBeCloseTo(plain.currentPose.xMm, 6);
      expect(gyro.currentPose.yMm).toBeCloseTo(plain.currentPose.yMm, 6);
      expect(gyro.currentPose.headingDeg).toBeCloseTo(plain.currentPose.headingDeg, 6);
    }
  });

  it('does not take its own drift for something holding its wheels', () => {
    // With physics, a wheel that drove less far than told would count towards a stall.
    const robot = model({ a: -0.03, b: -0.04, k: 5e-5 });
    const sim = withDrive(robot, undefined, null, { fixed: [], pushable: null });
    square(sim);
    const exact = withDrive(null, undefined, null, { fixed: [], pushable: null });
    square(exact);
    expect(sim.time).toBe(exact.time);
    expect(sim.contacts).toEqual([]);
    expect(sim.driveDistance()).toBeCloseTo(exact.driveDistance(), 6);
  });

  it('gives the same run for the same seed', () => {
    const robot = drawDrift({ seed: 2026, perMetreMm: null, per90Deg: null });
    const first = withDrive(robot);
    const second = withDrive(drawDrift({ seed: 2026, perMetreMm: null, per90Deg: null }));
    square(first);
    square(second);
    expect(second.frames).toEqual(first.frames);
  });
});

describe('the gyro in Python', () => {
  it('reads the heading the robot turned, clockwise, as a float: 90.0 after turn(90)', async () => {
    const result = await runProgram(
      load,
      input(`${DRIVE}
print(hub.imu.heading())
robot.turn(90)
print(hub.imu.heading())
robot.turn(-30)
print(hub.imu.heading(), robot.angle())
`),
    );
    expect(result.end).toEqual({ reason: 'finished' });
    expect(printed(result)).toEqual(['0.0', '90.0', '60.0 60']);
    expect(result.drift).toBeUndefined();
  });

  it('is set by reset_heading, but not while the drive base uses it and holds', async () => {
    const result = await runProgram(
      load,
      input(`${DRIVE}
hub.imu.reset_heading(45)
robot.turn(90)
print(hub.imu.heading())
robot.use_gyro(True)
robot.straight(100)
try:
    hub.imu.reset_heading(0)
except OSError as error:
    print('refused')
robot.stop()
hub.imu.reset_heading(10)
print(hub.imu.heading(), robot.angle())
robot.straight(50, then=Stop.COAST)
hub.imu.reset_heading(20)
robot.reset(0, 30)
print(hub.imu.heading(), robot.angle(), robot.distance())
`),
    );
    expect(result.end).toEqual({ reason: 'finished' });
    expect(printed(result)).toEqual(['135.0', 'refused', '10.0 10', '30.0 30 0']);
  });

  it('gives the drive base its heading with use_gyro, while the wheels drift from it', async () => {
    const program = `${DRIVE}
robot.turn(90)
robot.straight(300)
print(robot.angle(), round(hub.imu.heading()))
robot.use_gyro(True)
robot.turn(90)
robot.straight(300)
print(robot.angle(), round(hub.imu.heading()))
`;
    const drift = { seed: 5, perMetreMm: 20, per90Deg: 6 };
    const result = await runProgram(load, input(program, drift));
    expect(result.end).toEqual({ reason: 'finished' });
    const robot = drawDrift(drift);
    expect(result.drift).toEqual(robot);
    const [wheels, gyro] = printed(result).map((line) => line.split(' ').map(Number));
    // Without the gyro, the drive base counts what its wheels turned: 90. The gyro sees more.
    expect(wheels![0]).toBe(90);
    expect(wheels![1]).not.toBe(90);
    // With it, the drive base's angle is the gyro's heading, and its turn ends where it says.
    expect(gyro![0]).toBe(gyro![1]);
    expect(gyro![1]).toBe(wheels![1]! + 90);
  });
});
