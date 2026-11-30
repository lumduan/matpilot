import { describe, expect, it } from 'vitest';
import { footprint } from '../robots/shape';
import { newRobot } from '../robots/profile';
import { spotColor } from '../sim/sensors';
import { colorNameOf, reflectionOfColor } from './lines';
import { downSensors, planPath, type PathItem, type PathRoom, type PathSensing } from './path';
import { pathSpread } from './path-spread';
import { testPicture } from './test-picture';

const robot = {
  ...newRobot('Drifty'),
  sensors: [
    { type: 'color' as const, port: 'C' as const, xMm: 60, yMm: 40, facing: 'down' as const },
    { type: 'color' as const, port: 'D' as const, xMm: 60, yMm: -40, facing: 'down' as const },
  ],
  drift: { perMetreMm: 20, per90Deg: 2 },
};
const pixels = testPicture(2000, 1000, [{ x: 0, y: 600, w: 2000, h: 20, rgb: [20, 20, 20] }]);
const sensing: PathSensing = {
  widthMm: 2000,
  heightMm: 1000,
  reflectionAt: (x, y) => reflectionOfColor(spotColor(pixels, { x, y })),
  colorAt: (x, y) => colorNameOf(spotColor(pixels, { x, y })),
  line: { onLine: 7.8, onMat: 100, color: 'NONE' },
  sensors: downSensors(robot),
  wheels: { diameterMm: 56, trackMm: 112 },
};
const room: PathRoom = {
  widthMm: 2000,
  heightMm: 1000,
  walls: true,
  outline: footprint(robot),
  pushMmS: 150,
};
const start = { xMm: 400, yMm: 200, headingDeg: 90 };
const spreadOf = (items: readonly PathItem[]) => {
  const plan = planPath(start, items, sensing, room);
  return { plan, spread: pathSpread(start, plan, robot, sensing, room)! };
};

describe('how sure, on the Path tab (ADR 0021, 14e)', () => {
  it('needs the robot’s drift', () => {
    const plan = planPath(start, [{ kind: 'straight', mm: 300 }], sensing, room);
    expect(pathSpread(start, plan, newRobot('No drift'), sensing, room)).toBeNull();
  });

  it('grows along drives and turns, and shrinks where a move finds the robot’s place again', () => {
    const { plan, spread } = spreadOf([
      { kind: 'straight', mm: 250 },
      { kind: 'turn', degrees: 180 },
      { kind: 'turn', degrees: 180 },
      { kind: 'lineUp', leftPort: 'C', rightPort: 'D' },
      { kind: 'turn', degrees: 90 },
      { kind: 'straight', mm: 1000 },
    ]);
    expect(plan.items[3]!.problems).toEqual([]);
    const [, , turned, lined, , far] = spread.moves;
    // A full spin in two half turns adds a heading error (2° per 90°; turns one way and back would
    // cancel); lining up on the line takes it away, down to its own error (a choice, 0.3° each
    // way, in ./path-spread.ts).
    expect(turned!.headingDeg).toBeGreaterThan(2);
    expect(lined!.headingDeg).toBeLessThan(turned!.headingDeg / 2);
    // A metre's drive spreads the ends again.
    expect(far!.radiusMm).toBeGreaterThan(lined!.radiusMm);
    expect(spread.resets).toBe(1);
    expect(spread.unreliable.size).toBe(0);
    // Without the line-up the heading error from the turns goes on into the long drive.
    expect(spread.end.withResets).toBeLessThan(spread.end.withoutResets);
  });

  it('pins the place along the way where the robot drives to a line', () => {
    const { spread } = spreadOf([
      { kind: 'straight', mm: 300 },
      { kind: 'toLine', port: 'C', target: 'LINE' },
    ]);
    const [drive, found] = spread.moves;
    expect(found!.alongMm).toBeLessThan(drive!.alongMm);
    expect(found!.alongMm).toBeLessThan(4);
  });
});
