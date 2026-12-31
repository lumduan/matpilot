import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { movingGeometry } from '../ldraw/moving';
import { readBoxTable } from '../ldraw/parts';
import { footprint } from '../robots/shape';
import {
  COURSE_MOVING,
  COURSE_ROBOTS,
  readCourseRobot,
  type CourseRobotKind,
} from './course-robot';
import { robotTop } from './robot-top';

const table = readBoxTable(JSON.parse(readFileSync('third_party/ldraw/boxes.json', 'utf8')))!;

describe('the course robots from above', () => {
  it.each(Object.keys(COURSE_ROBOTS) as CourseRobotKind[])(
    'has pictures of the %s robot that lie where its model has it',
    (kind) => {
      const { id, file } = COURSE_ROBOTS[kind];
      const top = robotTop(id)!;
      const read = readCourseRobot(
        readFileSync(`src/lib/ldraw/fixtures/${file}`, 'utf8'),
        table,
        kind,
      )!;
      const box = footprint(read.robot);
      // The picture is of the parts themselves; the footprint of the body's box and the wheels.
      expect(Math.abs(top.body.minY - box.minY)).toBeLessThan(6);
      expect(Math.abs(top.body.maxY - box.maxY)).toBeLessThan(6);
      expect(Math.abs(top.body.minX - box.minX)).toBeLessThan(12);
      const { parts } = movingGeometry(read.model, read.found.frame, table, COURSE_MOVING);
      expect(parts).toHaveLength(2);
      for (const part of parts) {
        const drawn = top.moving[part.name.toLowerCase()]!;
        expect(drawn.axle.xMm).toBeCloseTo(part.point[0], 1);
        expect(drawn.axle.yMm).toBeCloseTo(part.point[1], 1);
        expect(drawn.axle.turns).toBeCloseTo(part.direction[2]);
      }
      for (const { url } of [top.body, ...Object.values(top.moving)]) {
        expect(existsSync(`public${url}`), url).toBe(true);
      }
    },
  );

  it('has none for a robot of the child’s own', () => {
    expect(robotTop('my-robot')).toBeNull();
  });
});
