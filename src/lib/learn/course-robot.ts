/**
 * The Learn course's robots (ADR 0022, D5): the example claw robot
 * (../ldraw/fixtures/claw-bot.ldr: two large motors on 56 mm wheels, two colour sensors looking
 * down, a medium motor turning a two-finger claw); for unit 12, the same robot with a distance
 * sensor at its back, looking back like a car's parking sensor
 * (../ldraw/fixtures/claw-bot-parking.ldr: one more build step, a 9-hole beam and the sensor on
 * four pins); for project 2, "Don't hit the car ahead" (ADR 0033, D6 C), the same robot with
 * the distance sensor at its front, looking forward like a car's radar
 * (../ldraw/fixtures/claw-bot-cruise.ldr: one more build step, the sensor on two pins in the claw
 * motor's left side, above the claw); and for project 6, "The robot vacuum", the same robot with
 * a touch sensor there instead, its button ahead of the claw's fingers like a vacuum's bumper
 * (../ldraw/fixtures/claw-bot-bumper.ldr: one more build step, the sensor on two pins). The site
 * serves the four files (scripts/vendor-assets.mjs copies them), so a child who builds one from
 * Studio's steps has the robot of the levels.
 *
 * Their ports are fixed, as the levels' blocks name them: the left wheel B, the right wheel A, the
 * claw E, the left colour sensor D, the right one C, and F for the one sensor more: the distance
 * sensor, at the back or at the front, or the touch sensor. Each device
 * is on its own side of the hub, whose B, D and F are on this robot's left and A, C and E on its
 * right. (Until 2026-12-23 the left colour sensor was C and the right one D, crossed over: programs
 * from then are changed as they are read, ./old-ports.ts.)
 */
import { applyModel, type ModelChoices } from '../ldraw/apply-model';
import { readLdraw, type LdrawModel } from '../ldraw/model';
import { submodelNames, type MovingPart } from '../ldraw/moving';
import type { BoxTable } from '../ldraw/parts';
import { robotFromModel, type ModelRobot } from '../ldraw/robot-from-model';
import { newRobot, type RobotProfile } from '../robots/profile';
import type { PortName } from '../blocks/pybricks';

/** Which of the course's robots a level uses; most use `claw`. */
export type CourseRobotKind = 'claw' | 'parking' | 'cruise' | 'bumper';

interface CourseRobotSpec {
  /** Its file in ../ldraw/fixtures/, and its name on the site. */
  readonly file: string;
  readonly url: string;
  readonly id: string;
  readonly name: string;
  /**
   * The front is the other way round from MatPilot's guess (../ldraw/robot-from-model.ts): a
   * distance sensor tells it the front, and the parking sensor looks back.
   */
  readonly turned: boolean;
}

export const COURSE_ROBOTS: Readonly<Record<CourseRobotKind, CourseRobotSpec>> = {
  claw: {
    file: 'claw-bot.ldr',
    url: '/vendor/learn/claw-bot.ldr',
    id: 'learn-claw-bot',
    name: 'Claw bot',
    turned: false,
  },
  parking: {
    file: 'claw-bot-parking.ldr',
    url: '/vendor/learn/claw-bot-parking.ldr',
    id: 'learn-claw-bot-parking',
    name: 'Claw bot with a parking sensor',
    turned: true,
  },
  cruise: {
    file: 'claw-bot-cruise.ldr',
    url: '/vendor/learn/claw-bot-cruise.ldr',
    id: 'learn-claw-bot-cruise',
    name: 'Claw bot with a front distance sensor',
    turned: false,
  },
  bumper: {
    file: 'claw-bot-bumper.ldr',
    url: '/vendor/learn/claw-bot-bumper.ldr',
    id: 'learn-claw-bot-bumper',
    name: 'Claw bot with a bumper',
    turned: false,
  },
};

export const COURSE_ROBOT_URL = COURSE_ROBOTS.claw.url;
/**
 * The claw robot's printable building guide, made in BrickLink Studio from the same parts
 * (scripts/build-guides/README.md; copied here by scripts/vendor-assets.mjs).
 */
export const COURSE_GUIDE_URL = '/vendor/learn/claw-bot-build-guide.pdf';
/** How many pages it prints; ./course-robot.test.ts counts them in the file. */
export const COURSE_GUIDE_PAGES = 49;
export const COURSE_ROBOT_FILE = COURSE_ROBOTS.claw.file;
export const COURSE_ROBOT_ID = COURSE_ROBOTS.claw.id;
export const PARKING_ROBOT_URL = COURSE_ROBOTS.parking.url;
export const PARKING_ROBOT_FILE = COURSE_ROBOTS.parking.file;
export const CRUISE_ROBOT_URL = COURSE_ROBOTS.cruise.url;
export const CRUISE_ROBOT_FILE = COURSE_ROBOTS.cruise.file;
export const BUMPER_ROBOT_URL = COURSE_ROBOTS.bumper.url;
export const BUMPER_ROBOT_FILE = COURSE_ROBOTS.bumper.file;

export const COURSE_PORTS = {
  left: 'B',
  right: 'A',
  claw: 'E',
  leftColour: 'D',
  rightColour: 'C',
  distance: 'F',
  touch: 'F',
} as const satisfies Record<string, PortName>;

/** The claw's fingers: both on motor E, the left one through a second gear (ratio −1). */
export const COURSE_MOVING: readonly MovingPart[] = [
  { submodel: 'claw-right.ldr', port: COURSE_PORTS.claw, axis: 'y', ratio: 1 },
  { submodel: 'claw-left.ldr', port: COURSE_PORTS.claw, axis: 'y', ratio: -1 },
];

/**
 * The claw's moving parts for a LEGO model opened on the Robots page (ADR 0017's dialog; the
 * maintainer's decision of 2026-12-18), when the model is the course's claw robot: it places both
 * of `COURSE_MOVING`'s finger submodels, by name (as claw-bot.ldr and its three variants do),
 * and has exactly one motor besides the wheels, the claw's. Its fingers are then `COURSE_MOVING`,
 * turned by the motor on `port` (the port the child gives that motor, "Motor 1"), each named as
 * the model writes it. `null` for any other model: its moving parts start at none.
 */
export function courseClawMoving(
  model: LdrawModel,
  found: ModelRobot,
  port: PortName | undefined,
): MovingPart[] | null {
  if (!port || found.motors.filter((motor) => motor.drives === null).length !== 1) return null;
  const names = submodelNames(model);
  const parts: MovingPart[] = [];
  for (const part of COURSE_MOVING) {
    const name = names.find((each) => each.trim().toLowerCase() === part.submodel.toLowerCase());
    if (!name) return null;
    parts.push({ ...part, submodel: name, port });
  }
  return parts;
}

/** The course's port for each sensor a course robot can have. */
function coursePort(sensor: ModelRobot['sensors'][number]): PortName {
  if (sensor.sensor === 'distance') return COURSE_PORTS.distance;
  if (sensor.sensor === 'force') return COURSE_PORTS.touch;
  return sensor.yMm > 0 ? COURSE_PORTS.leftColour : COURSE_PORTS.rightColour;
}

/**
 * The ports the LEGO model dialog starts with for MatPilot's own claw robot, on a robot nobody has
 * given a port yet: the ones its building guide and every level name (B, A, E, D, C, F). Until
 * 2026-12-28 it started at A, B, E, C, D, where the wheels and the colour sensors are crossed over.
 * `null` for any other model, and for a robot with ports of its own: they are the child's.
 */
export function courseChoices(
  model: LdrawModel,
  found: ModelRobot,
  robot: RobotProfile,
): ModelChoices | null {
  const untouched = newRobot();
  if (
    robot.motors.length > 0 ||
    robot.sensors.length > 0 ||
    robot.model ||
    robot.drive.left !== untouched.drive.left ||
    robot.drive.right !== untouched.drive.right ||
    !courseClawMoving(model, found, COURSE_PORTS.claw)
  ) {
    return null;
  }
  const sensors = found.sensors.map(coursePort);
  // Another model with fingers of these names, or one sensor too many, is not the course's.
  if (new Set(sensors).size !== sensors.length) return null;
  return {
    left: COURSE_PORTS.left,
    right: COURSE_PORTS.right,
    sensors,
    motors: [{ port: COURSE_PORTS.claw, name: 'claw' }],
  };
}

/** A course robot read from its model: the profile, the model, and what the model says. */
export interface CourseRobotRead {
  readonly robot: RobotProfile;
  readonly model: LdrawModel;
  readonly found: ModelRobot;
}

/** A course robot from its model's text and the parts' sizes; `null` if it cannot be read. */
export function readCourseRobot(
  text: string,
  table: BoxTable,
  kind: CourseRobotKind = 'claw',
): CourseRobotRead | null {
  const spec = COURSE_ROBOTS[kind];
  const read = readLdraw(text, spec.file);
  if (!read.ok) return null;
  const found = robotFromModel(read.model, table, { turned: spec.turned });
  if (!found.ok) return null;
  const sensors = found.robot.sensors.map(coursePort);
  const motors = found.robot.motors
    .filter((motor) => motor.drives === null)
    .map(() => ({ port: COURSE_PORTS.claw as PortName, name: 'claw' }));
  const base = { ...newRobot(spec.name), id: spec.id };
  const robot = applyModel(
    base,
    found.robot,
    { left: COURSE_PORTS.left, right: COURSE_PORTS.right, motors, sensors },
    { fileName: spec.file, text, turned: spec.turned, moving: COURSE_MOVING },
  );
  return { robot, model: read.model, found: found.robot };
}

/** The course robot from its model's text and the parts' sizes; `null` if it cannot be read. */
export function courseRobot(
  text: string,
  table: BoxTable,
  kind: CourseRobotKind = 'claw',
): RobotProfile | null {
  return readCourseRobot(text, table, kind)?.robot ?? null;
}
