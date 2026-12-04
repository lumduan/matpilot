import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { COURSE_PORTS, readCourseRobot } from '../learn/course-robot';
import { readLdraw, type LdrawModel } from './model';
import { shaftConnections } from './test-connections';
import { realBoxTable } from './test-models';

/**
 * The parking robot (fixtures/claw-bot-parking.ldr, Learn unit 12): the claw robot with one more
 * build step, a distance sensor at its back looking back, on a 9-hole beam pinned to the ball
 * caster. Its parts hold by the LDraw library's holes, as claw-build.test.ts checks the rest.
 */
const fixture = (name: string) =>
  readFileSync(join(process.cwd(), 'src/lib/ldraw/fixtures', name), 'utf8');
const base = fixture('claw-bot.ldr');
const parking = fixture('claw-bot-parking.ldr');
const read = (text: string, name: string): LdrawModel => {
  const found = readLdraw(text, name);
  if (!found.ok) throw new Error(found.message);
  return found.model;
};
const model = read(parking, 'claw-bot-parking.ldr');
const table = realBoxTable();

describe('the parking robot, as a build', () => {
  it('is the claw robot line for line, then one more step', () => {
    const own = parking.split('\n');
    const end = own.indexOf('0 NOFILE');
    // The last step: its words, six parts, and its end.
    const step = own.slice(end - 8, end);
    expect(step[0]).toMatch(/^0 \/\/ The parking sensor/);
    expect(step.at(-1)).toBe('0 STEP');
    expect(step.slice(1, -1).map((line) => line.split(/\s+/).at(-1))).toEqual([
      '2780.dat',
      '2780.dat',
      '40490.dat',
      '2780.dat',
      '2780.dat',
      '37316c01.dat',
    ]);
    // Everything else, after its own six lines of name and words, is claw-bot.ldr's.
    expect([...own.slice(6, end - 8), ...own.slice(end)]).toEqual(base.split('\n').slice(5));
    expect(read(base, 'claw-bot.ldr').parts.length + 6).toBe(model.parts.length);
  });

  it('holds the beam on two pins in the ball caster, and the sensor on two pins in the beam', () => {
    const index = (name: string) => model.parts.findIndex((part) => part.name === name);
    const sensor = index('37316');
    const beam = model.parts.length - 4;
    expect(model.parts[beam]!.name).toBe('40490');
    const pins = shaftConnections(model).filter((shaft) =>
      shaft.through.some((through) => through.part === beam),
    );
    const caster = index('39370');
    const into = (part: number) =>
      pins.filter((shaft) => shaft.through.some((through) => through.part === part)).length;
    expect(into(caster)).toBe(2);
    expect(into(sensor)).toBe(2);
  });

  it('has its distance sensor at the back, looking back, in port F', () => {
    const course = readCourseRobot(parking, table, 'parking')!;
    expect(course).not.toBeNull();
    const distance = course.robot.sensors.find((sensor) => sensor.type === 'distance')!;
    expect(distance).toMatchObject({ port: COURSE_PORTS.distance, facing: 'backward' });
    expect(distance.xMm).toBeLessThan(-110);
    // The claw robot's own sensors and claw are where they were: the colour sensors in front.
    const colours = course.robot.sensors.filter((sensor) => sensor.type === 'color');
    expect(colours.map((sensor) => sensor.xMm)).toEqual([24, 24]);
    // It still stands on its wheels and the caster's ball: the sensor's 40 g hang behind the
    // ball, but the robot's weight stays between it and the wheels' axle (balance.ts).
    const balance = course.found.balance;
    if (balance?.state !== 'stands') throw new Error(`it ${balance?.state ?? 'has no weight'}`);
    expect(balance.on.what).toBe('the ball caster');
    expect(balance.weight.xMm).toBeLessThan(0);
    expect(balance.weight.xMm).toBeGreaterThan(balance.on.xMm + 40);
    expect(balance.tips === null || balance.tips.atMmS2 > 733).toBe(true);
  });
});
