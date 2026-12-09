import { describe, expect, it } from 'vitest';
import type { Frame } from '../sim/engine';
import { QUIET_BELOW, USUAL_WHEELS, motorSpeeds, motorTone } from './motor';

/** Frames every 20 ms from a pose that changes by `step` each frame. */
function frames(
  count: number,
  step: (i: number) => { xMm: number; yMm: number; headingDeg: number },
  parts?: (i: number) => number[],
): Frame[] {
  return Array.from({ length: count }, (_, i) => ({
    t: i * 20,
    pose: step(i),
    ...(parts ? { parts: parts(i) } : {}),
  }));
}

/** Degrees a second of a wheel of the usual size rolling at this many mm/s. */
const wheel = (mmPerSecond: number) => (mmPerSecond * 360) / (Math.PI * 56);

describe('the motors’ speeds during a run', () => {
  it('turn both wheels alike when the robot drives straight', () => {
    // 200 mm/s along +x.
    const run = frames(10, (i) => ({ xMm: i * 4, yMm: 0, headingDeg: 0 }));
    const speeds = motorSpeeds(run, 50);
    expect(speeds.left).toBeCloseTo(wheel(200), 6);
    expect(speeds.right).toBeCloseTo(wheel(200), 6);
    expect(speeds.parts).toEqual([]);
  });

  it('read forward along the robot’s heading, and backward as negative', () => {
    // Facing up the mat (90°), driving down it: backward at 100 mm/s.
    const run = frames(10, (i) => ({ xMm: 0, yMm: -i * 2, headingDeg: 90 }));
    const speeds = motorSpeeds(run, 30);
    expect(speeds.left).toBeCloseTo(-wheel(100), 6);
    expect(speeds.right).toBeCloseTo(-wheel(100), 6);
  });

  it('turn the wheels opposite ways when the robot spins on the spot', () => {
    // 90 °/s counter-clockwise (left): the right wheel forward, the left one back.
    const run = frames(10, (i) => ({ xMm: 0, yMm: 0, headingDeg: i * 1.8 }));
    const speeds = motorSpeeds(run, 40);
    const rim = (Math.PI / 2) * (USUAL_WHEELS.trackMm / 2);
    expect(speeds.right).toBeCloseTo(wheel(rim), 6);
    expect(speeds.left).toBeCloseTo(-wheel(rim), 6);
  });

  it('take a turn through ±180° the short way', () => {
    const run = frames(3, (i) => ({ xMm: 0, yMm: 0, headingDeg: [179, -179, -177][i]! }));
    expect(motorSpeeds(run, 0).right).toBeGreaterThan(0);
    expect(motorSpeeds(run, 0).right).toBeCloseTo(motorSpeeds(run, 20).right, 6);
  });

  it('use the program’s own wheels when it made a drive base', () => {
    const run = frames(5, (i) => ({ xMm: i * 4, yMm: 0, headingDeg: 0 }));
    const big = motorSpeeds(run, 20, { wheelDiameterMm: 112, trackMm: 112 });
    expect(big.left).toBeCloseTo(wheel(200) / 2, 6);
  });

  it('give each moving part’s motor its speed', () => {
    const run = frames(
      5,
      () => ({ xMm: 0, yMm: 0, headingDeg: 0 }),
      (i) => [i * 6, 0],
    );
    expect(motorSpeeds(run, 25).parts).toEqual([300, 0]);
  });

  it('are still before the run, at its end and with no frames', () => {
    const run = frames(5, (i) => ({ xMm: i * 4, yMm: 0, headingDeg: 0 }));
    expect(motorSpeeds(run, -5)).toEqual({ left: 0, right: 0, parts: [] });
    expect(motorSpeeds(run, 80)).toEqual({ left: 0, right: 0, parts: [] });
    expect(motorSpeeds(run, 500)).toEqual({ left: 0, right: 0, parts: [] });
    expect(motorSpeeds([], 0)).toEqual({ left: 0, right: 0, parts: [] });
  });
});

describe('a motor’s sound', () => {
  it('is silent when the motor is still or nearly so', () => {
    expect(motorTone(0).level).toBe(0);
    expect(motorTone(QUIET_BELOW - 1).level).toBe(0);
    expect(motorTone(Number.NaN).level).toBe(0);
  });

  it('rises in pitch and loudness with speed, either way round', () => {
    const slow = motorTone(100);
    const fast = motorTone(-900);
    expect(fast.frequency).toBeGreaterThan(slow.frequency);
    expect(fast.level).toBeGreaterThan(slow.level);
    expect(motorTone(-300)).toEqual(motorTone(300));
  });

  it('goes no higher than a motor’s top speed, and no louder than full', () => {
    expect(motorTone(5000)).toEqual(motorTone(1100));
    expect(motorTone(5000).level).toBeLessThanOrEqual(1);
  });
});
