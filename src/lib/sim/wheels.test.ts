import { describe, expect, it } from 'vitest';
import { drawDrift } from './drift';
import { Simulation, type Frame, type SimPhysics, type SimRobot } from './engine';
import { wheelsAt } from './wheels';

/** SPIKE motors, 56 mm wheels 112 mm apart, the left motor turned round. */
const ROBOT: SimRobot = {
  wheelDiameterMm: 56,
  trackMm: 112,
  left: 'A',
  right: 'B',
  mirrored: 'left',
  motorTopSpeedDegS: 1000,
  outline: { minX: -70, maxX: 100, minY: -60, maxY: 60 },
};
const TURN_MM = Math.PI * 56;
/** Nothing on the mat, but solid objects on: a wall then holds the wheels. */
const SOLID: SimPhysics = { fixed: [], pushable: null };

interface Options {
  readonly robot?: SimRobot;
  readonly walls?: boolean;
  readonly physics?: SimPhysics | null;
  readonly drift?: ReturnType<typeof drawDrift> | null;
  /** The program's own numbers for its drive base. */
  readonly program?: readonly [wheelMm: number, trackMm: number];
}

/** A robot in the middle of a mat, its motors made as the generated Python makes them. */
function robotOnMat(options: Options = {}) {
  const robot = options.robot ?? ROBOT;
  const sim = new Simulation(
    robot,
    { xMm: 500, yMm: 500, headingDeg: 0 },
    120_000,
    options.walls ? { widthMm: 1000, heightMm: 1000 } : null,
    options.physics ?? null,
    options.drift ?? null,
  );
  sim.addMotor(robot.left, robot.mirrored === 'left');
  sim.addMotor(robot.right, robot.mirrored === 'right');
  const [wheel, track] = options.program ?? [robot.wheelDiameterMm, robot.trackMm];
  sim.addDrive(robot.left, robot.right, wheel, track, null);
  return sim;
}

const atEnd = (sim: Simulation) => {
  sim.finish();
  return wheelsAt(sim.frames, sim.time)!;
};

describe('how far the drive wheels have turned', () => {
  it('is one turn for each π × diameter the robot drives', () => {
    const sim = robotOnMat();
    sim.straight(TURN_MM, true);
    const [left, right] = atEnd(sim);
    expect(left).toBeCloseTo(360, 6);
    expect(right).toBeCloseTo(360, 6);
    // 2.3 turns of a 56 mm wheel are 405 mm, and of an 88 mm one 636 mm.
    const big = robotOnMat({ robot: { ...ROBOT, wheelDiameterMm: 88 } });
    big.straight(2.3 * Math.PI * 88, true);
    expect(atEnd(big)[0]).toBeCloseTo(2.3 * 360, 6);
    expect(big.currentPose.xMm - 500).toBeCloseTo(635.9, 1);
  });

  it('goes back when the robot backs up, to where the wheels were', () => {
    const sim = robotOnMat();
    sim.straight(-TURN_MM / 2, true);
    expect(atEnd(sim)[0]).toBeCloseTo(-180, 6);
    expect(atEnd(sim)[1]).toBeCloseTo(-180, 6);
    sim.straight(TURN_MM / 2, true);
    expect(atEnd(sim)[0]).toBeCloseTo(0, 6);
  });

  it('turns the wheels opposite ways, equally, on the spot', () => {
    const sim = robotOnMat();
    // Clockwise: the left wheel forward and the right one back, each along a circle of the track.
    sim.turn(90, true);
    const [left, right] = atEnd(sim);
    expect(left).toBeCloseTo(((Math.PI * 112) / 4 / TURN_MM) * 360, 6);
    expect(right).toBeCloseTo(-left, 6);
    expect(sim.currentPose.headingDeg).toBeCloseTo(-90, 6);
  });

  it('turns one wheel only when one motor runs', () => {
    const sim = robotOnMat();
    sim.runAngle('B', 360, 400, true);
    expect(atEnd(sim)).toEqual([0, expect.closeTo(400, 6)]);
    expect(sim.currentPose.headingDeg).toBeGreaterThan(0);
  });

  it('turns the outer wheel further in a curve, by the two circles they roll', () => {
    const sim = robotOnMat();
    // 200 mm/s and 60 °/s clockwise: a circle 191 mm in radius, the left wheel on its outside.
    sim.driveForever(200, 60);
    sim.wait(1000);
    const [left0, right0] = atEnd(sim);
    sim.wait(1000);
    const [left1, right1] = atEnd(sim);
    const mm = (degrees: number) => (degrees / 360) * TURN_MM;
    const turned = (60 * Math.PI) / 180;
    expect(mm(left1 - left0)).toBeCloseTo(200 + turned * 56, 6);
    expect(mm(right1 - right0)).toBeCloseTo(200 - turned * 56, 6);
  });

  it('agrees with the robot’s path at every moment: each wheel rolls as far as it goes', () => {
    const sim = robotOnMat();
    sim.straight(300, true);
    sim.turn(-120, true);
    sim.driveForever(-150, 80);
    sim.wait(1500);
    sim.stopDrive();
    sim.straight(100, true);
    sim.finish();
    const rolled = [0, 0];
    let farthest = 0;
    for (let i = 1; i < sim.frames.length; i += 1) {
      const [a, b] = [sim.frames[i - 1]!, sim.frames[i]!];
      const turn = ((b.pose.headingDeg - a.pose.headingDeg) * Math.PI) / 180;
      const mid = (a.pose.headingDeg * Math.PI) / 180 + turn / 2;
      const forward =
        (b.pose.xMm - a.pose.xMm) * Math.cos(mid) + (b.pose.yMm - a.pose.yMm) * Math.sin(mid);
      rolled[0]! += forward - (turn * 112) / 2;
      rolled[1]! += forward + (turn * 112) / 2;
      for (const side of [0, 1] as const) {
        const angle = (b.wheels![side] / 360) * TURN_MM;
        farthest = Math.max(farthest, Math.abs(angle - rolled[side]!));
      }
    }
    // The chords between frames are a hair shorter than the arc.
    expect(farthest).toBeLessThan(0.05);
  });

  it('is the wheels’ own turn, whatever wheels the program thinks it has', () => {
    // The program is told 62.4 mm: for 200 mm it turns its real 56 mm wheels less.
    const sim = robotOnMat({ program: [62.4, 112] });
    sim.straight(200, true);
    const [left] = atEnd(sim);
    expect(left).toBeCloseTo((200 / (Math.PI * 62.4)) * 360, 6);
    expect((left / 360) * TURN_MM).toBeCloseTo(sim.currentPose.xMm - 500, 6);
  });

  it('rolls forward whichever motor is mounted turned round', () => {
    const sim = robotOnMat({ robot: { ...ROBOT, mirrored: 'right' } });
    sim.straight(TURN_MM, true);
    expect(atEnd(sim)[0]).toBeCloseTo(360, 6);
    expect(atEnd(sim)[1]).toBeCloseTo(360, 6);
  });

  it('turns no wheel when a program sets a motor’s angle', () => {
    const sim = robotOnMat();
    sim.runAngle('A', 360, 90, true);
    sim.resetAngle('A', 5000);
    sim.wait(100);
    expect(atEnd(sim)[0]).toBeCloseTo(90, 6);
    sim.runAngle('A', 360, 90, true);
    expect(atEnd(sim)[0]).toBeCloseTo(180, 6);
  });

  it('stands still while a wall holds the robot, and slips there with solid objects off', () => {
    // The robot's front is 100 mm ahead: 400 mm from the wall.
    const held = robotOnMat({ walls: true, physics: SOLID });
    held.driveForever(200, 0);
    held.wait(4000);
    expect((atEnd(held)[0] / 360) * TURN_MM).toBeCloseTo(400, 0);
    expect(held.currentPose.xMm).toBeCloseTo(900, 0);
    const slips = robotOnMat({ walls: true });
    slips.driveForever(200, 0);
    slips.wait(4000);
    expect((atEnd(slips)[0] / 360) * TURN_MM).toBeGreaterThan(700);
    expect(slips.currentPose.xMm).toBeCloseTo(900, 0);
  });

  it('is what the wheels rolled when the robot drives like a real one, not where it got to', () => {
    const drift = drawDrift({ seed: 7, perMetreMm: 40, per90Deg: 3 });
    const sim = robotOnMat({ drift });
    sim.straight(300, true);
    expect((atEnd(sim)[0] / 360) * TURN_MM).toBeCloseTo(300, 6);
    const far = Math.hypot(sim.currentPose.xMm - 500, sim.currentPose.yMm - 500);
    expect(Math.abs(far - 300)).toBeGreaterThan(1);
  });
});

describe('the wheels at a moment of a run', () => {
  const sim = robotOnMat();
  sim.straight(300, true);
  sim.turn(90, true);
  sim.straight(-200, true);
  sim.finish();
  const frames: readonly Frame[] = sim.frames;

  it('depends on the time alone: forward, back, in any order and at any step', () => {
    const times = Array.from({ length: 60 }, (_, i) => (i * sim.time) / 59);
    const played = times.map((t) => wheelsAt(frames, t));
    const back = [...times].reverse().map((t) => wheelsAt(frames, t));
    expect(back.reverse()).toEqual(played);
    for (let i = 0; i < 60; i += 7) expect(wheelsAt(frames, times[i]!)).toEqual(played[i]);
  });

  it('is between the two frames around it, and the ends’ beyond them', () => {
    const [a, b] = [frames[10]!, frames[11]!];
    const [left] = wheelsAt(frames, a.t + (b.t - a.t) / 4)!;
    expect(left).toBeCloseTo(a.wheels![0] + (b.wheels![0] - a.wheels![0]) / 4, 9);
    expect(wheelsAt(frames, -5)).toEqual([0, 0]);
    expect(wheelsAt(frames, 1e9)).toEqual(frames.at(-1)!.wheels);
  });

  it('is unknown for a run that never started', () => {
    expect(wheelsAt([], 0)).toBeNull();
    expect(wheelsAt([{ t: 0 }], 0)).toBeNull();
  });
});
