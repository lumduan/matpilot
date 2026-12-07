import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  COURSE_MOVING,
  COURSE_PORTS,
  COURSE_ROBOT_FILE,
  COURSE_ROBOT_ID,
} from '../learn/course-robot';
import { applyModel } from '../ldraw/apply-model';
import { readLdraw } from '../ldraw/model';
import { robotFromModel } from '../ldraw/robot-from-model';
import { realBoxTable } from '../ldraw/test-models';
import { EXAMPLE_ROBOT_NAME, EXAMPLE_ROBOT_URL, exampleRobot } from './example';
import {
  cleanRobotName,
  newRobot,
  parseRobotFile,
  readRobot,
  robotData,
  robotProblems,
  robotRecord,
  serializeRobotFile,
  type RobotProfile,
} from './profile';

const text = readFileSync(join(process.cwd(), 'src/lib/ldraw/fixtures', COURSE_ROBOT_FILE), 'utf8');
const table = realBoxTable();
const example = exampleRobot(text, table)!;

describe('the Robots page’s example robot', () => {
  it('is the Learn course’s claw robot, from the model the site serves', () => {
    expect(EXAMPLE_ROBOT_URL).toBe('/vendor/learn/claw-bot.ldr');
    expect(example).not.toBeNull();
    expect(robotProblems(example)).toEqual([]);
    expect(example.drive.left).toBe(COURSE_PORTS.left);
    expect(example.drive.right).toBe(COURSE_PORTS.right);
    expect(example.motors).toEqual([{ port: COURSE_PORTS.claw, name: 'claw' }]);
    expect(example.sensors.map((sensor) => [sensor.type, sensor.port, sensor.facing])).toEqual([
      ['color', expect.stringMatching(/^[CD]$/), 'down'],
      ['color', expect.stringMatching(/^[CD]$/), 'down'],
    ]);
    // The left colour sensor (+y) is C, the right one D.
    for (const sensor of example.sensors) {
      expect(sensor.port).toBe(sensor.yMm > 0 ? COURSE_PORTS.leftColour : COURSE_PORTS.rightColour);
    }
    expect(example.model?.fileName).toBe(COURSE_ROBOT_FILE);
    expect(example.model?.text).toBe(text);
    expect(example.model?.moving).toEqual(COURSE_MOVING);
    // Weighed from its parts, as a robot made from a model is.
    expect(example.massG).toBeGreaterThan(0);
  });

  it('is what loading the model on the Robots page with the course’s ports makes', () => {
    const read = readLdraw(text, COURSE_ROBOT_FILE);
    if (!read.ok) throw new Error(read.message);
    const found = robotFromModel(read.model, table, { turned: false });
    if (!found.ok) throw new Error(found.message);
    const loaded = applyModel(
      newRobot(),
      found.robot,
      {
        left: COURSE_PORTS.left,
        right: COURSE_PORTS.right,
        motors: [{ port: COURSE_PORTS.claw, name: 'claw' }],
        sensors: found.robot.sensors.map((sensor) =>
          sensor.yMm > 0 ? COURSE_PORTS.leftColour : COURSE_PORTS.rightColour,
        ),
      },
      { fileName: COURSE_ROBOT_FILE, text, turned: false, moving: COURSE_MOVING },
    );
    // All but what names it: its id, its name and its notes.
    const made = (robot: RobotProfile) => ({ ...robotRecord(robot), id: '', name: '', notes: '' });
    expect(made(example)).toEqual(made(loaded));
  });

  it('says it is an example, in its name and its notes', () => {
    expect(example.name).toBe(EXAMPLE_ROBOT_NAME);
    expect(example.name.startsWith('Example')).toBe(true);
    expect(example.notes).toMatch(/example/i);
    // The name is kept as it is when stored and read back (a colon would be dropped).
    expect(cleanRobotName(example.name)).toBe(example.name);
    expect(robotData(readRobot(robotRecord(example))!)).toEqual(robotData(example));
  });

  it('gets an id of its own each time, never the Learn course robot’s', () => {
    const again = exampleRobot(text, table)!;
    expect(example.id).not.toBe(COURSE_ROBOT_ID);
    expect(again.id).not.toBe(example.id);
  });

  it('is saved and loaded as a robot file like any robot', () => {
    const parsed = parseRobotFile(serializeRobotFile(example));
    expect(parsed.ok && robotRecord(parsed.robot)).toEqual(robotRecord(example));
  });

  it('is null when the model cannot be read', () => {
    expect(exampleRobot('not a model', table)).toBeNull();
  });
});
