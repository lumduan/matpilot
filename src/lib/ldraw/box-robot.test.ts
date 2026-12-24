import { describe, expect, it } from 'vitest';
import { newRobot, type RobotProfile } from '../robots/profile';
import { footprint } from '../robots/shape';
import { bodyBoxes, type BodyBox } from './box-robot';

const boxesOf = (robot: RobotProfile) =>
  bodyBoxes({ outline: footprint(robot), heightMm: robot.body.heightMm, wheels: robot.wheels });

const overlap = (a: BodyBox, b: BodyBox) =>
  a.min.every((value, i) => Math.min(a.max[i]!, b.max[i]!) - Math.max(value, b.min[i]!) > 1e-6);

/** Each wheel, open to its side: from its inner face out past the body. */
const wheelRooms = ({ wheels: { diameterMm, widthMm, trackMm } }: RobotProfile): BodyBox[] =>
  [1, -1].map((side) => {
    const inner = (side * (trackMm - widthMm)) / 2;
    const outer = side * 1000;
    return {
      min: [-diameterMm / 2, Math.min(inner, outer), 0],
      max: [diameterMm / 2, Math.max(inner, outer), diameterMm],
    };
  });

describe('the body of a robot with no LEGO model', () => {
  const plain = newRobot();
  const robots: Record<string, RobotProfile> = {
    'a new robot': plain,
    'big wheels at its back': {
      ...plain,
      body: { widthMm: 120, lengthMm: 180, heightMm: 90, axleFromBackMm: 10 },
      wheels: { diameterMm: 88, widthMm: 14, trackMm: 150 },
    },
    'lower than its wheels': {
      ...plain,
      body: { widthMm: 160, lengthMm: 200, heightMm: 40, axleFromBackMm: 70 },
    },
    'wheels close together': { ...plain, wheels: { diameterMm: 56, widthMm: 14, trackMm: 16 } },
  };

  it.each(Object.keys(robots))('leaves both wheels open to the side: %s', (name) => {
    const robot = robots[name]!;
    const boxes = boxesOf(robot);
    expect(boxes.length).toBeGreaterThan(1);
    for (const room of wheelRooms(robot)) {
      for (const box of boxes) expect(overlap(box, room), JSON.stringify(box)).toBe(false);
    }
    boxes.forEach((a, i) => {
      for (const b of boxes.slice(i + 1)) expect(overlap(a, b)).toBe(false);
    });
  });

  it('still fills the outline from end to end and side to side, as tall as before', () => {
    const boxes = boxesOf(plain);
    const o = footprint(plain);
    expect([0, 1, 2].map((i) => Math.min(...boxes.map((box) => box.min[i]!)))).toEqual([
      o.minX,
      o.minY,
      14,
    ]);
    expect([0, 1, 2].map((i) => Math.max(...boxes.map((box) => box.max[i]!)))).toEqual([
      o.maxX,
      o.maxY,
      14 + 0.8 * 120,
    ]);
  });
});
