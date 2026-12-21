import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { COURSE_MOVING, COURSE_PORTS, readCourseRobot } from '../learn/course-robot';
import { footprint } from '../robots/shape';
import { readLdraw, type LdrawModel } from './model';
import { boxRect, movingGeometry, turnedRects, type RobotRect } from './moving';
import { shaftConnections } from './test-connections';
import { realBoxTable } from './test-models';

/**
 * The cruise robot (fixtures/claw-bot-cruise.ldr, Learn project 2, "Don't hit the car ahead",
 * ADR 0033 D6 C): the claw robot with one more build step, a distance sensor at its front looking
 * forward, like a car's radar, on two pins in the claw motor's left side. Its parts hold by the
 * LDraw library's holes, as claw-build.test.ts checks the rest; the claw, open or closed, stays
 * out of the sensor's view; and the robot still stands on its wheels and its ball caster.
 */
const fixture = (name: string) =>
  readFileSync(join(process.cwd(), 'src/lib/ldraw/fixtures', name), 'utf8');
const base = fixture('claw-bot.ldr');
const cruise = fixture('claw-bot-cruise.ldr');
const read = (text: string, name: string): LdrawModel => {
  const found = readLdraw(text, name);
  if (!found.ok) throw new Error(found.message);
  return found.model;
};
const model = read(cruise, 'claw-bot-cruise.ldr');
const table = realBoxTable();
const course = readCourseRobot(cruise, table, 'cruise')!;
const claw = readCourseRobot(base, table, 'claw')!;

/**
 * How wide the sensor's view is taken to be: a cone this many degrees each way from straight ahead
 * of its eyes. An estimate, on the wide side: LEGO publishes no beam width for the SPIKE Prime
 * distance sensor (an ultrasonic sensor), so a part inside even a wide cone counts as in its way.
 */
const VIEW_DEG = 30;

/** The first point of a rectangle (ROBOT frame, mm) inside the sensor's view, or `null`. */
function inView(rect: RobotRect, eye: { x: number; y: number; z: number }) {
  const steps = 8;
  const at = (min: number, max: number, k: number) => min + ((max - min) * k) / steps;
  for (let i = 0; i <= steps; i++)
    for (let j = 0; j <= steps; j++)
      for (let k = 0; k <= steps; k++) {
        const p = {
          x: at(rect.minX, rect.maxX, i),
          y: at(rect.minY, rect.maxY, j),
          z: at(rect.minZ, rect.maxZ, k),
        };
        const ahead = p.x - eye.x;
        if (ahead <= 0.5) continue;
        const aside = Math.hypot(p.y - eye.y, p.z - eye.z);
        if ((Math.atan2(aside, ahead) * 180) / Math.PI < VIEW_DEG) return p;
      }
  return null;
}

describe('the cruise robot, as a build', () => {
  it('is the claw robot line for line, then one more step', () => {
    const own = cruise.split('\n');
    const end = own.indexOf('0 NOFILE');
    // The last step: its words, three parts, and its end.
    const step = own.slice(end - 5, end);
    expect(step[0]).toMatch(/^0 \/\/ The front distance sensor/);
    expect(step.at(-1)).toBe('0 STEP');
    expect(step.slice(1, -1).map((line) => line.split(/\s+/).at(-1))).toEqual([
      '2780.dat',
      '2780.dat',
      '37316c01.dat',
    ]);
    // Everything else, after its own six lines of name and words, is claw-bot.ldr's.
    expect([...own.slice(6, end - 5), ...own.slice(end)]).toEqual(base.split('\n').slice(5));
    expect(read(base, 'claw-bot.ldr').parts.length + 3).toBe(model.parts.length);
  });

  it('holds the sensor on two pins in the claw motor’s left side, one above the other', () => {
    const index = (name: string) => model.parts.findIndex((part) => part.name === name);
    const sensor = index('37316');
    const motor = index('54696');
    const pins = shaftConnections(model).filter((shaft) =>
      shaft.through.some((through) => through.part === sensor),
    );
    expect(pins).toHaveLength(2);
    for (const pin of pins) {
      expect(pin.name).toBe('2780');
      // Half in the motor, half in the sensor: each a pin's whole stud.
      expect(pin.through.map((through) => [through.name, through.how])).toEqual(
        expect.arrayContaining([
          ['54696', 'pin'],
          ['37316', 'pin'],
        ]),
      );
      expect(pin.through.find((through) => through.part === motor)!.to).toBeGreaterThanOrEqual(
        pin.through.find((through) => through.part === sensor)!.from,
      );
    }
    // One above the other, so the sensor cannot swing about either pin.
    const [a, b] = pins.map((pin) => pin.a);
    expect(Math.abs(a![1] - b![1])).toBe(40);
    expect(a![2]).toBe(b![2]);
  });

  it('touches no other part than the claw motor it is pinned to', () => {
    expect(model.parts.at(-1)!.name).toBe('37316');
    const { body } = movingGeometry(model, course.found.frame, table, COURSE_MOVING);
    // The sensor is the model's last part, so its box is the body's last.
    const rects = body.map(boxRect);
    const sensor = rects.at(-1)!;
    const overlaps = rects.filter(
      (rect, i) =>
        i !== rects.length - 1 &&
        rect.minX < sensor.maxX - 0.5 &&
        rect.maxX > sensor.minX + 0.5 &&
        rect.minY < sensor.maxY - 0.5 &&
        rect.maxY > sensor.minY + 0.5 &&
        rect.minZ < sensor.maxZ - 0.5 &&
        rect.maxZ > sensor.minZ + 0.5,
    );
    // Only its two pins reach into it.
    expect(overlaps).toHaveLength(2);
  });

  it('has its distance sensor at the front, looking forward, in port F, above the claw', () => {
    const distance = course.robot.sensors.find((sensor) => sensor.type === 'distance')!;
    expect(distance).toMatchObject({ port: COURSE_PORTS.distance, facing: 'forward' });
    // Its eyes: 91.6 mm ahead of the wheels' axle, 32 mm left of the middle, 84 mm up.
    expect(distance.xMm).toBeCloseTo(91.6, 1);
    expect(distance.yMm).toBeCloseTo(32, 1);
    const found = course.found.sensors.find((sensor) => sensor.sensor === 'distance')!;
    expect(found.zMm).toBeCloseTo(84, 1);
    // The claw robot's own sensors and claw are where they were: the colour sensors in front.
    const colours = course.robot.sensors.filter((sensor) => sensor.type === 'color');
    expect(colours.map((sensor) => [sensor.port, sensor.xMm, sensor.yMm])).toEqual(
      claw.robot.sensors.map((sensor) => [sensor.port, sensor.xMm, sensor.yMm]),
    );
    expect(course.robot.motors).toEqual(claw.robot.motors);
    expect(course.robot.drive).toEqual(claw.robot.drive);
    // No longer, no wider than the claw robot seen from above: the sensor stays inside its
    // outline (the claw's fingers reach as far forward, the wheels as far out).
    const [own, theirs] = [footprint(course.robot), footprint(claw.robot)];
    expect(own.maxX).toBeLessThan(theirs.maxX + 1);
    expect(own.maxY).toBeLessThan(theirs.maxY + 1);
    expect(own.minX).toBeCloseTo(theirs.minX, 0);
    expect(own.minY).toBeCloseTo(theirs.minY, 0);
  });

  it('keeps the claw, open or closed, out of the sensor’s view, and the rest of the robot too', () => {
    const found = course.found.sensors.find((sensor) => sensor.sensor === 'distance')!;
    const eye = { x: found.xMm, y: found.yMm, z: found.zMm };
    const { parts, body } = movingGeometry(model, course.found.frame, table, COURSE_MOVING);
    expect(parts.map((part) => part.name)).toEqual(['claw-right.ldr', 'claw-left.ldr']);
    for (const rect of body.map(boxRect)) expect(inView(rect, eye)).toBeNull();
    // The claw motor's whole turn either way: wide open to closed on nothing.
    for (let motor = -60; motor <= 60; motor += 5) {
      for (const part of parts) {
        for (const rect of turnedRects(part, motor * part.ratio)) {
          expect(inView(rect, eye), `${part.name} at ${motor}°`).toBeNull();
        }
      }
    }
    // The fingers, the claw's parts that reach ahead of its axles, are far below the eyes: their
    // tops 16 mm up, the eyes 84 mm.
    const fingers = parts.flatMap((part) =>
      turnedRects(part, 0).filter((rect) => rect.maxX > part.point[0] + 20),
    );
    expect(fingers.length).toBeGreaterThan(0);
    expect(Math.max(...fingers.map((rect) => rect.maxZ))).toBeLessThan(20);
  });

  it('still stands on its wheels and its ball caster, and stops at the drive base’s rate without tipping', () => {
    const balance = course.found.balance;
    if (balance?.state !== 'stands') throw new Error(`it ${balance?.state ?? 'has no weight'}`);
    expect(balance.on.what).toBe('the ball caster');
    // The sensor's 34 g hang 76 mm ahead of the axle: the weight moves forward, still behind it.
    const before = claw.found.balance;
    if (before?.state !== 'stands') throw new Error('the claw robot does not stand');
    expect(balance.weight.xMm).toBeGreaterThan(before.weight.xMm);
    expect(balance.weight.xMm).toBeLessThan(-10);
    expect(balance.weight.xMm).toBeGreaterThan(balance.on.xMm + 40);
    // A stop at the drive base's own 733 mm/s² does not tip it forward (../robots/motion.ts).
    expect(balance.tips === null || balance.tips.atMmS2 > 733 * 3).toBe(true);
  });
});
