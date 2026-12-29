import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { portsSummary } from '../blocks/program-robot';
import { realBoxTable } from '../ldraw/test-models';
import { robotProblems } from '../robots/profile';
import { ALL_LEVELS } from './cards';
import { COURSE_ROBOTS, courseRobot, type CourseRobotKind } from './course-robot';
import {
  asBuilt,
  COLOUR_SENSORS_KEY,
  colourSensors,
  oneSensorNeeds,
  setColourSensors,
  storedColourSensors,
  subscribeColourSensors,
} from './real-robot';

const table = realBoxTable();
const read = (kind: CourseRobotKind) =>
  courseRobot(
    readFileSync(join(process.cwd(), 'src/lib/ldraw/fixtures', COURSE_ROBOTS[kind].file), 'utf8'),
    table,
    kind,
  )!;

describe('the robot as the learner built it', () => {
  it.each(Object.keys(COURSE_ROBOTS) as CourseRobotKind[])(
    'the %s robot with one colour sensor keeps the left one, on D, and all else',
    (kind) => {
      const robot = read(kind);
      const one = asBuilt(robot, 1);
      const ports = (each: typeof robot) =>
        each.sensors.map((sensor) => `${sensor.type} ${sensor.port}`).sort();
      expect(ports(robot)).toContain('color C');
      expect(ports(one)).toEqual(ports(robot).filter((port) => port !== 'color C'));
      expect(ports(one)).toContain('color D');
      expect(robotProblems(one)).toEqual([]);
      expect({ ...one, id: robot.id, name: robot.name, sensors: robot.sensors }).toEqual(robot);
      expect(one.id).not.toBe(robot.id);
      expect(one.name).not.toBe(robot.name);
    },
  );

  it('is the same robot with two, and when it has only one to start with', () => {
    const robot = read('claw');
    expect(asBuilt(robot, 2)).toBe(robot);
    const one = asBuilt(robot, 1);
    expect(asBuilt(one, 1)).toBe(one);
  });

  it('lets the Blocks page mark a block that wants the sensor it has not', () => {
    const uses = [
      { device: 'ColorSensor', port: 'C', wheel: false },
      { device: 'ColorSensor', port: 'D', wheel: false },
    ] as unknown as Parameters<typeof portsSummary>[2];
    const summary = portsSummary(asBuilt(read('claw'), 1), null, uses);
    expect(summary.warn).toBe(true);
    expect(summary.devices).toEqual([
      {
        kind: 'color',
        ports: [
          { port: 'C', origin: 'not-on-robot' },
          { port: 'D', origin: 'robot' },
        ],
      },
    ]);
  });
});

describe('what a level needs', () => {
  it('says nothing with two sensors, and names the levels that need more with one', () => {
    const both = ALL_LEVELS.find((level) => level.colour === 'both')!;
    const left = ALL_LEVELS.find((level) => !level.colour)!;
    expect(oneSensorNeeds(both, 2)).toBeNull();
    expect(oneSensorNeeds(both, 1)).toBe('both');
    expect(oneSensorNeeds(left, 1)).toBeNull();
    expect(oneSensorNeeds(null, 1)).toBeNull();
  });
});

describe('the choice', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('is two unless one was chosen', () => {
    expect([null, '', '2', '1', 'one'].map(storedColourSensors)).toEqual([2, 2, 2, 1, 2]);
  });

  it('is kept in this browser, heard by the page, and works where nothing can be kept', () => {
    const kept = new Map<string, string>();
    const storage = {
      getItem: (key: string) => kept.get(key) ?? null,
      setItem: (key: string, value: string) => void kept.set(key, value),
      removeItem: (key: string) => void kept.delete(key),
    };
    vi.stubGlobal('window', {
      localStorage: storage,
      addEventListener: () => {},
      removeEventListener: () => {},
    });
    const heard = vi.fn();
    const stop = subscribeColourSensors(heard);
    expect(colourSensors()).toBe(2);
    setColourSensors(1);
    expect(colourSensors()).toBe(1);
    expect(kept.get(COLOUR_SENSORS_KEY)).toBe('1');
    storage.setItem = () => {
      throw new Error('full');
    };
    storage.removeItem = () => {
      throw new Error('blocked');
    };
    setColourSensors(2);
    expect(colourSensors()).toBe(2);
    expect(heard).toHaveBeenCalledTimes(2);
    stop();
    setColourSensors(1);
    expect(heard).toHaveBeenCalledTimes(2);
  });
});
