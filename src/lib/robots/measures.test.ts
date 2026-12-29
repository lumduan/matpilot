import { describe, expect, it } from 'vitest';
import { MEASURES, VIEW, measureViews, type Dimension, type MeasureSection } from './measures';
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
const all = (of: RobotProfile, section: MeasureSection, sensor = 0) =>
  measureViews(of, section, sensor).flatMap((view) => view.dimensions);
const long = ({ from, to }: Dimension) => Math.hypot(to.x - from.x, to.y - from.y);
const by = (dimensions: readonly Dimension[]) =>
  Object.fromEntries(dimensions.map((each) => [each.id, each]));

describe('the arrows for a robot’s lengths', () => {
  it('has one for every box of a section, with the box’s number', () => {
    for (const section of ['body', 'wheels', 'sensors'] as const) {
      const marks = Object.fromEntries(all(robot, section).map((each) => [each.id, each.mark]));
      expect(marks).toEqual(MEASURES[section]);
      expect(new Set(Object.values(marks)).size).toBe(Object.keys(marks).length);
    }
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
    const [view] = measureViews(robot, 'sensors', 1);
    const { ahead, left } = by(view!.dimensions);
    const spot = view!.sensors[1]!;
    expect([ahead!.from.y, ahead!.to.y]).toEqual([view!.pivot!.y, spot.y]);
    expect(ahead!.to.y).toBeLessThan(ahead!.from.y);
    expect([left!.from.x, left!.to.x]).toEqual([view!.pivot!.x, spot.x]);
    // Both are outside the robot, clear of its sensors.
    expect(ahead!.from.x).toBeLessThan(view!.wheels[0]!.x);
    expect(left!.from.y).toBeLessThan(view!.body.y);
    // This one is on the right.
    expect(left!.to.x).toBeGreaterThan(left!.from.x);
    expect(measureViews({ ...robot, sensors: [] }, 'sensors')).toEqual([]);
    // One that stands out in front of the body is in the picture, and so is its arrow.
    const out = measureViews(
      { ...robot, sensors: [{ ...robot.sensors[0]!, xMm: 400 }] },
      'sensors',
    )[0]!;
    expect(out.sensors[0]!.y).toBeGreaterThan(20);
    expect(out.dimensions[1]!.from.y).toBeLessThan(out.sensors[0]!.y);
  });

  it('stay in the picture, also while a number is half typed', () => {
    const odd: RobotProfile[] = [
      robot,
      { ...robot, body: { widthMm: 1, lengthMm: 1, heightMm: 1, axleFromBackMm: 900 } },
      { ...robot, body: { widthMm: 1e9, lengthMm: 20, heightMm: NaN, axleFromBackMm: -5 } },
      { ...robot, wheels: { diameterMm: 0, widthMm: 0, trackMm: 1 } },
      { ...robot, wheels: { diameterMm: 300, widthMm: 100, trackMm: 1000 } },
    ];
    for (const each of odd) {
      for (const section of ['body', 'wheels'] as const) {
        for (const { id, from, to, badge } of all(each, section)) {
          for (const point of [from, to, badge]) {
            expect(point.x, id).toBeGreaterThanOrEqual(0);
            expect(point.x, id).toBeLessThanOrEqual(VIEW.width);
            expect(point.y, id).toBeGreaterThanOrEqual(0);
            expect(point.y, id).toBeLessThanOrEqual(VIEW.height);
          }
        }
      }
    }
  });
});
