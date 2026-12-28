import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { COURSE_MOVING, COURSE_PORTS, readCourseRobot } from '../learn/course-robot';
import { footprint } from '../robots/shape';
import { readLdraw, type LdrawModel } from './model';
import { boxRect, movingGeometry, turnedRects } from './moving';
import { shaftConnections } from './test-connections';
import { realBoxTable } from './test-models';

/**
 * The bumper robot (fixtures/claw-bot-bumper.ldr, Learn project 6, "The robot vacuum", ADR 0033
 * D6 C): the claw robot with one more build step, a touch sensor at its front on two pins in the
 * claw motor's left side, where project 2's distance sensor goes, but by its back holes, so its
 * button is the first part of the robot to meet a wall. Its parts hold by the LDraw library's
 * holes, as claw-build.test.ts checks the rest; the button stays ahead of the claw's fingers, open
 * or closed; and the robot still stands on its wheels and its ball caster.
 */
const fixture = (name: string) =>
  readFileSync(join(process.cwd(), 'src/lib/ldraw/fixtures', name), 'utf8');
const base = fixture('claw-bot.ldr');
const bumper = fixture('claw-bot-bumper.ldr');
const read = (text: string, name: string): LdrawModel => {
  const found = readLdraw(text, name);
  if (!found.ok) throw new Error(found.message);
  return found.model;
};
const model = read(bumper, 'claw-bot-bumper.ldr');
const table = realBoxTable();
const course = readCourseRobot(bumper, table, 'bumper')!;
const claw = readCourseRobot(base, table, 'claw')!;

/**
 * How far the button can be pushed in, at the most, mm: an estimate on the wide side, the length of
 * the LDraw button's axle hole (u9462.dat: 20 LDU). MatPilot has no source for the real travel.
 */
const TRAVEL_MM = 8;

describe('the bumper robot, as a build', () => {
  it('is the claw robot line for line, then one more step', () => {
    const own = bumper.split('\n');
    const end = own.indexOf('0 NOFILE');
    // The last step: its words, three parts, and its end.
    const step = own.slice(end - 5, end);
    expect(step[0]).toMatch(/^0 \/\/ The touch sensor/);
    expect(step.at(-1)).toBe('0 STEP');
    expect(step.slice(1, -1).map((line) => line.split(/\s+/).at(-1))).toEqual([
      '2780.dat',
      '2780.dat',
      '37312c01.dat',
    ]);
    // Everything else, after its own six lines of name and words, is claw-bot.ldr's.
    expect([...own.slice(6, end - 5), ...own.slice(end)]).toEqual(base.split('\n').slice(5));
    expect(read(base, 'claw-bot.ldr').parts.length + 3).toBe(model.parts.length);
  });

  it('holds the sensor on two pins in the claw motor’s left side, one above the other', () => {
    const index = (name: string) => model.parts.findIndex((part) => part.name === name);
    const sensor = index('37312');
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
          ['37312', 'pin'],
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
    expect(model.parts.at(-1)!.name).toBe('37312');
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

  it('has its touch sensor at the front, looking forward, in port F, above the claw', () => {
    const touch = course.robot.sensors.find((sensor) => sensor.type === 'force')!;
    expect(touch).toMatchObject({ port: COURSE_PORTS.touch, facing: 'forward' });
    // Its button: 108 mm ahead of the wheels' axle, 16 mm left of the middle, 84 mm up.
    expect(touch.xMm).toBeCloseTo(108, 1);
    expect(touch.yMm).toBeCloseTo(16, 1);
    const found = course.found.sensors.find((sensor) => sensor.sensor === 'force')!;
    expect(found.zMm).toBeCloseTo(84, 1);
    // The claw robot's own sensors and claw are where they were: the colour sensors in front.
    const colours = course.robot.sensors.filter((sensor) => sensor.type === 'color');
    expect(colours.map((sensor) => [sensor.port, sensor.xMm, sensor.yMm])).toEqual(
      claw.robot.sensors.map((sensor) => [sensor.port, sensor.xMm, sensor.yMm]),
    );
    expect(course.robot.motors).toEqual(claw.robot.motors);
    expect(course.robot.drive).toEqual(claw.robot.drive);
    // Longer than the claw robot by the button, and no wider.
    const [own, theirs] = [footprint(course.robot), footprint(claw.robot)];
    expect(own.maxX).toBeCloseTo(108, 0);
    expect(own.maxX).toBeGreaterThan(theirs.maxX + 15);
    expect(own.maxY).toBeCloseTo(theirs.maxY, 0);
    expect(own.minX).toBeCloseTo(theirs.minX, 0);
    expect(own.minY).toBeCloseTo(theirs.minY, 0);
  });

  it('meets a wall with its button before anything else, the claw open or closed', () => {
    const touch = course.robot.sensors.find((sensor) => sensor.type === 'force')!;
    const { parts, body } = movingGeometry(model, course.found.frame, table, COURSE_MOVING);
    expect(parts.map((part) => part.name)).toEqual(['claw-right.ldr', 'claw-left.ldr']);
    // The rest of the robot's body, the sensor (its last box) left out.
    const front = Math.max(...body.slice(0, -1).map((box) => boxRect(box).maxX));
    expect(touch.xMm - front).toBeGreaterThan(TRAVEL_MM);
    // The claw motor's whole turn either way: wide open to closed on nothing.
    let fingers = 0;
    for (let motor = -60; motor <= 60; motor += 5) {
      for (const part of parts) {
        for (const rect of turnedRects(part, motor * part.ratio)) {
          fingers = Math.max(fingers, rect.maxX);
        }
      }
    }
    // Pressed all the way in, the button is still ahead of the fingertips.
    expect(touch.xMm - fingers).toBeGreaterThan(TRAVEL_MM);
  });

  it('still stands on its wheels and its ball caster, and stops at the drive base’s rate without tipping', () => {
    const balance = course.found.balance;
    if (balance?.state !== 'stands') throw new Error(`it ${balance?.state ?? 'has no weight'}`);
    expect(balance.on.what).toBe('the ball caster');
    const before = claw.found.balance;
    if (before?.state !== 'stands') throw new Error('the claw robot does not stand');
    // The sensor's 19 g hang ahead of the axle: the weight moves forward, still behind it.
    expect(balance.weight.xMm).toBeGreaterThan(before.weight.xMm);
    expect(balance.weight.xMm).toBeLessThan(-10);
    expect(balance.weight.xMm).toBeGreaterThan(balance.on.xMm + 40);
    // A stop at the drive base's own 733 mm/s² does not tip it forward (../robots/motion.ts).
    expect(balance.tips === null || balance.tips.atMmS2 > 733 * 3).toBe(true);
  });
});
