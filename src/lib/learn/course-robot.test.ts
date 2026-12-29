import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { applyModel, defaultChoices } from '../ldraw/apply-model';
import { readLdraw } from '../ldraw/model';
import { robotFromModel } from '../ldraw/robot-from-model';
import { DRIVING_BASE_MPD, realBoxTable } from '../ldraw/test-models';
import { newRobot } from '../robots/profile';
import {
  BUMPER_ROBOT_FILE,
  COURSE_GUIDE_PAGES,
  COURSE_MOVING,
  COURSE_ROBOT_FILE,
  CRUISE_ROBOT_FILE,
  PARKING_ROBOT_FILE,
  courseChoices,
  courseClawMoving,
} from './course-robot';

const table = realBoxTable();
const fixture = (file: string) =>
  readFileSync(join(process.cwd(), 'src/lib/ldraw/fixtures', file), 'utf8');

/** A model as the Robots page's "Open the LEGO model…" reads it. */
function opened(text: string, fileName: string) {
  const read = readLdraw(text, fileName);
  if (!read.ok) throw new Error(read.message);
  const found = robotFromModel(read.model, table, { turned: false });
  if (!found.ok) throw new Error(found.message);
  return { model: read.model, found: found.robot };
}

describe('the claw’s moving parts, filled in for MatPilot’s claw robot (2026-12-18)', () => {
  it('are the course’s, turned by the port the child gives the claw’s motor', () => {
    const { model, found } = opened(fixture(COURSE_ROBOT_FILE), COURSE_ROBOT_FILE);
    expect(courseClawMoving(model, found, 'D')).toEqual(
      COURSE_MOVING.map((part) => ({ ...part, port: 'D' })),
    );
    // claw-right.ldr turns with the motor, claw-left.ldr the other way (ratio −1), about y.
    expect(courseClawMoving(model, found, 'D')).toEqual([
      { submodel: 'claw-right.ldr', port: 'D', axis: 'y', ratio: 1 },
      { submodel: 'claw-left.ldr', port: 'D', axis: 'y', ratio: -1 },
    ]);
  });

  it('follow the dialog’s first port for “Motor 1”, as a new robot opens the model', () => {
    const { model, found } = opened(fixture(COURSE_ROBOT_FILE), COURSE_ROBOT_FILE);
    const choices = defaultChoices(found, newRobot());
    expect(choices.motors).toHaveLength(1);
    const moving = courseClawMoving(model, found, choices.motors[0]!.port);
    expect(moving?.every((part) => part.port === choices.motors[0]!.port)).toBe(true);
    // What "Use these numbers" keeps: the robot's model with its claw.
    const robot = applyModel(newRobot(), found, choices, {
      fileName: COURSE_ROBOT_FILE,
      text: fixture(COURSE_ROBOT_FILE),
      turned: false,
      moving: moving!,
    });
    expect(robot.model?.moving).toEqual(moving);
  });

  it('start with the course’s ports on a robot with none of its own', () => {
    const read = (file: string) => opened(fixture(file), file);
    const claw = read(COURSE_ROBOT_FILE);
    const given = courseChoices(claw.model, claw.found, newRobot());
    expect(given).toMatchObject({ left: 'B', right: 'A', motors: [{ port: 'E', name: 'claw' }] });
    // The left sensor D, the right one C, whichever the model names first.
    claw.found.sensors.forEach((sensor, index) => {
      expect(given!.sensors[index]).toBe(sensor.yMm > 0 ? 'D' : 'C');
    });
    for (const file of [PARKING_ROBOT_FILE, CRUISE_ROBOT_FILE, BUMPER_ROBOT_FILE]) {
      const { model, found } = read(file);
      expect([...courseChoices(model, found, newRobot())!.sensors].sort()).toEqual(['C', 'D', 'F']);
    }
    // The child's own ports stay, and another model gets free ones.
    for (const own of [
      { motors: [{ port: 'D' as const, name: 'Arm' }] },
      { drive: { ...newRobot().drive, left: 'C' as const } },
    ]) {
      expect(courseChoices(claw.model, claw.found, { ...newRobot(), ...own })).toBeNull();
    }
    const base = opened(DRIVING_BASE_MPD, 'base.mpd');
    expect(courseChoices(base.model, base.found, newRobot())).toBeNull();
  });

  it('are filled in for the parking, cruise and bumper robots, the claw robot with one more sensor', () => {
    for (const file of [PARKING_ROBOT_FILE, CRUISE_ROBOT_FILE, BUMPER_ROBOT_FILE]) {
      const { model, found } = opened(fixture(file), file);
      expect(courseClawMoving(model, found, 'E')).toEqual(
        COURSE_MOVING.map((part) => ({ ...part, port: 'E' })),
      );
    }
  });

  it('are not filled in for another model', () => {
    const base = opened(DRIVING_BASE_MPD, 'base.mpd');
    expect(courseClawMoving(base.model, base.found, 'E')).toBeNull();
    // The claw robot with a finger renamed is not MatPilot's claw robot any more.
    const renamed = opened(
      fixture(COURSE_ROBOT_FILE).replaceAll('claw-left.ldr', 'finger.ldr'),
      COURSE_ROBOT_FILE,
    );
    expect(courseClawMoving(renamed.model, renamed.found, 'E')).toBeNull();
    // No port for the claw's motor yet.
    const claw = opened(fixture(COURSE_ROBOT_FILE), COURSE_ROBOT_FILE);
    expect(courseClawMoving(claw.model, claw.found, undefined)).toBeNull();
  });
});

describe('the building guide', () => {
  it('has as many pages as its button says', () => {
    const pdf = readFileSync(
      join(process.cwd(), 'scripts/build-guides/claw-bot/claw-bot-build-guide.pdf'),
      'latin1',
    );
    expect(pdf.match(/\/Type\s*\/Page\b(?!s)/g)).toHaveLength(COURSE_GUIDE_PAGES);
  });
});
