/**
 * The Robots page's example robot, for a visitor with no robot yet ("Try an example"): the Learn
 * course's claw robot (../learn/course-robot.ts), read from the same LEGO model the site serves
 * (/vendor/learn/claw-bot.ldr) with the course's ports and moving claw. It is the robot a child
 * gets by loading that model on the Robots page and giving it those ports, named and described as
 * MatPilot's example so it is never taken for the child's own.
 */
import { COURSE_ROBOT_URL, courseRobot } from '../learn/course-robot';
import type { BoxTable } from '../ldraw/parts';
import { newRobotId, type RobotProfile } from './profile';

/** Where the site serves the example's model (scripts/vendor-assets.mjs copies it). */
export const EXAMPLE_ROBOT_URL = COURSE_ROBOT_URL;

/** Its name: a file name may not hold a colon, so a dash (../robots/profile.ts, cleanRobotName). */
export const EXAMPLE_ROBOT_NAME = 'Example – claw robot';

export const EXAMPLE_ROBOT_NOTES =
  'MatPilot’s example robot: the claw robot of the Learn course, made from its LEGO® model (claw-bot.ldr). Change anything you like, or press New robot to describe your own.';

/**
 * The example robot from its model's text and the LEGO parts' sizes, with an id of its own (so
 * adding it again, after deleting it, makes a new robot); `null` if the model cannot be read.
 */
export function exampleRobot(text: string, table: BoxTable): RobotProfile | null {
  const robot = courseRobot(text, table, 'claw');
  return robot
    ? { ...robot, id: newRobotId(), name: EXAMPLE_ROBOT_NAME, notes: EXAMPLE_ROBOT_NOTES }
    : null;
}
