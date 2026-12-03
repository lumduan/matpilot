/**
 * The Learn course's robot (ADR 0022, D5): the example claw robot
 * (../ldraw/fixtures/claw-bot.ldr: two large motors on 56 mm wheels, two colour sensors looking
 * down, a medium motor turning a two-finger claw). The site serves the same file at
 * COURSE_ROBOT_URL (scripts/vendor-assets.mjs copies it), so a child who builds it from Studio's
 * steps has the robot of the levels.
 *
 * Its ports are fixed, as the levels' blocks name them: the left wheel B, the right wheel A, the
 * claw E, the left colour sensor C and the right one D.
 */
import { applyModel } from '../ldraw/apply-model';
import { readLdraw } from '../ldraw/model';
import type { MovingPart } from '../ldraw/moving';
import type { BoxTable } from '../ldraw/parts';
import { robotFromModel } from '../ldraw/robot-from-model';
import { newRobot, type RobotProfile } from '../robots/profile';
import type { PortName } from '../blocks/pybricks';

export const COURSE_ROBOT_URL = '/vendor/learn/claw-bot.ldr';
export const COURSE_ROBOT_FILE = 'claw-bot.ldr';
export const COURSE_ROBOT_ID = 'learn-claw-bot';

export const COURSE_PORTS = {
  left: 'B',
  right: 'A',
  claw: 'E',
  leftColour: 'C',
  rightColour: 'D',
} as const satisfies Record<string, PortName>;

/** The claw's fingers: both on motor E, the left one through a second gear (ratio −1). */
export const COURSE_MOVING: readonly MovingPart[] = [
  { submodel: 'claw-right.ldr', port: COURSE_PORTS.claw, axis: 'y', ratio: 1 },
  { submodel: 'claw-left.ldr', port: COURSE_PORTS.claw, axis: 'y', ratio: -1 },
];

/** The course robot from its model's text and the parts' sizes; `null` if it cannot be read. */
export function courseRobot(text: string, table: BoxTable): RobotProfile | null {
  const read = readLdraw(text, COURSE_ROBOT_FILE);
  if (!read.ok) return null;
  const found = robotFromModel(read.model, table);
  if (!found.ok) return null;
  const sensors = found.robot.sensors.map((sensor): PortName =>
    sensor.yMm > 0 ? COURSE_PORTS.leftColour : COURSE_PORTS.rightColour,
  );
  const motors = found.robot.motors
    .filter((motor) => motor.drives === null)
    .map(() => ({ port: COURSE_PORTS.claw as PortName, name: 'claw' }));
  const base = { ...newRobot('Claw bot'), id: COURSE_ROBOT_ID };
  return applyModel(
    base,
    found.robot,
    { left: COURSE_PORTS.left, right: COURSE_PORTS.right, motors, sensors },
    { fileName: COURSE_ROBOT_FILE, text, turned: false, moving: COURSE_MOVING },
  );
}
