import { describe, expect, it } from 'vitest';
import {
  MEASURES,
  ROBOT_MEASURES,
  VIEW,
  robotViews,
  type Dimension,
  type MeasureSection,
} from './measures';
import { newRobot, type RobotProfile } from './profile';

const robot: RobotProfile = {
  ...newRobot('Test'),
  body: { widthMm: 126, lengthMm: 200, heightMm: 110, axleFromBackMm: 72 },
  wheels: { diameterMm: 56, widthMm: 14, trackMm: 112 },
  sensors: [
    { type: 'color', port: 'D', xMm: 90, yMm: 24, facing: 'down' },
    { type: 'color', port: 'C', xMm: 90, yMm: -24, facing: 'down' },
  ],
};
const all = (of: RobotProfile, section: MeasureSection | null, sensor = 0) => {
  const { above, side } = robotViews(of, section, sensor);
  return [...above.dimensions, ...side.dimensions];
};
const long = ({ from, to }: Dimension) => Math.hypot(to.x - from.x, to.y - from.y);
const by = (dimensions: readonly Dimension[]) =>
  Object.fromEntries(dimensions.map((each) => [each.id, each]));

describe('the arrows for a robot’s lengths', () => {
  it('has one for every box of a tab, with the number in the box', () => {
    for (const section of ['body', 'wheels', 'sensors'] as const) {
      expect(new Set(all(robot, section).map((each) => each.id))).toEqual(
        new Set(MEASURES[section]),
      );
    }
    const mm = (section: MeasureSection, sensor = 0) =>
      Object.fromEntries(all(robot, section, sensor).map((each) => [each.id, each.mm]));
    expect(mm('body')).toEqual({ width: 126, length: 200, height: 110, axle: 72 });
    expect(mm('wheels')).toEqual({ diameter: 56, wheelWidth: 14, track: 112 });
    expect(mm('sensors', 1)).toEqual({ ahead: 90, left: -24 });
    expect(all(robot, null)).toEqual([]);
    expect(ROBOT_MEASURES).toHaveLength(7);
  });

  it('are as long as the robot is, all on one scale', () => {
    const { width, length, height, axle } = by(all(robot, 'body'));
    const scale = long(length!) / 200;
    expect(long(width!) / scale).toBeCloseTo(126);
    expect(long(height!) / scale).toBeCloseTo(110);
    expect(long(axle!) / scale).toBeCloseTo(72);
    const { diameter, wheelWidth, track } = by(all(robot, 'wheels'));
    expect(long(diameter!) / scale).toBeCloseTo(56);
    expect(long(wheelWidth!) / scale).toBeCloseTo(14);
    // From the left side of one wheel to the left side of the other is the axle track.
    expect(long(track!) / scale).toBeCloseTo(112);
  });

  it('go from the point between the wheels ahead, then to the sensor’s side', () => {
    const { above } = robotViews(robot, 'sensors', 1);
    const { ahead, left } = by(above.dimensions);
    const spot = above.sensors[1]!;
    expect([ahead!.from.y, ahead!.to.y]).toEqual([above.pivot.y, spot.y]);
    expect(ahead!.to.y).toBeLessThan(ahead!.from.y);
    expect([left!.from.x, left!.to.x]).toEqual([above.pivot.x, spot.x]);
    // Both are outside the robot, clear of its sensors.
    expect(ahead!.from.x).toBeLessThan(above.wheels.left.x);
    expect(left!.from.y).toBeLessThan(above.body.y);
    // This one is on the right.
    expect(left!.to.x).toBeGreaterThan(left!.from.x);
    expect(all({ ...robot, sensors: [] }, 'sensors')).toEqual([]);
    // One that stands out in front of the body is in the drawing, and so is its arrow.
    const out = robotViews(
      { ...robot, sensors: [{ ...robot.sensors[0]!, xMm: 400 }] },
      'sensors',
    ).above;
    expect(out.sensors[0]!.y).toBeGreaterThan(20);
    expect(by(out.dimensions).left!.from.y).toBeLessThan(out.sensors[0]!.y);
  });

  it('turns around the middle of the drawing, and the circle it sweeps is inside it', () => {
    const { above } = robotViews(robot);
    expect(above.pivot).toEqual({ x: VIEW / 2, y: VIEW / 2 });
    expect(above.turnRadius).toBeLessThan(VIEW / 2);
    // The circle goes through the farthest corner: here the front's.
    const corner = Math.hypot(above.body.x - above.pivot.x, above.body.y - above.pivot.y);
    expect(corner).toBeCloseTo(above.turnRadius);
  });

  it('stay in the drawing, also while a number is half typed', () => {
    const odd: RobotProfile[] = [
      robot,
      { ...robot, body: { widthMm: 1, lengthMm: 1, heightMm: 1, axleFromBackMm: 900 } },
      { ...robot, body: { widthMm: 1e9, lengthMm: 20, heightMm: NaN, axleFromBackMm: -5 } },
      { ...robot, body: { ...robot.body, heightMm: 1000 } },
      { ...robot, wheels: { diameterMm: 0, widthMm: 0, trackMm: 1 } },
      { ...robot, wheels: { diameterMm: 300, widthMm: 100, trackMm: 1000 } },
    ];
    for (const each of odd) {
      for (const section of ['body', 'wheels', 'sensors'] as const) {
        const { above, side } = robotViews(each, section);
        const views = [
          { dimensions: above.dimensions, height: VIEW },
          { dimensions: side.dimensions, height: side.height },
        ];
        for (const { dimensions, height } of views) {
          for (const { id, from, to, label } of dimensions) {
            for (const point of [from, to, label]) {
              expect(point.x, id).toBeGreaterThanOrEqual(0);
              expect(point.x, id).toBeLessThanOrEqual(VIEW);
              expect(point.y, id).toBeGreaterThanOrEqual(0);
              expect(point.y, id).toBeLessThanOrEqual(height);
            }
          }
        }
      }
    }
  });
});
