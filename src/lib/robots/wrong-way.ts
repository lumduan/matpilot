/**
 * "It drives the wrong way?" (2026-12-28): a robot told to go forward 200 mm and then turn right
 * 90° did something else. What it did says which cable or which motor the profile has wrong, so the
 * child answers two questions with pictures and never needs to know why.
 *
 * Two things can be wrong, each on its own or both: the two wheels' cables are the other way round
 * (`left` and `right`), and the motor said to be mounted turned round is the other one
 * (`mirrored`). Which of the two gives what is worked out in ./wrong-way.test.ts from the wiring
 * itself, for all of them.
 *
 * A positive turn of the drive base is to the right, seen from above, and straight() with a positive
 * distance is forward: cited in ./drive-program.ts.
 */
import { driveBaseProgram } from './drive-program';
import type { RobotProfile } from './profile';

/** What the robot did when it was told to go forward. */
export type Went = 'forward' | 'backward' | 'round';
/** What it did when it was told to turn right. */
export type Turned = 'right' | 'left';

type Drive = RobotProfile['drive'];

export const WAY_DISTANCE_MM = 200;
export const WAY_TURN_DEG = 90;

const other = (side: 'left' | 'right') => (side === 'left' ? 'right' : 'left');

/** The profile's drive as it has to be for the robot to do what it is told. */
export function drivePutRight(drive: Drive, went: Exclude<Went, 'round'>, turned: Turned): Drive {
  const backward = went === 'backward';
  const wrongTurn = turned === 'left';
  const cables = backward !== wrongTurn;
  return {
    ...drive,
    ...(cables ? { left: drive.right, right: drive.left } : {}),
    ...(wrongTurn ? { mirrored: other(drive.mirrored) } : {}),
  };
}

/** The two moves to watch: forward, a pause, then a turn to the right. */
export function wayProgram(robot: RobotProfile): string {
  return driveBaseProgram({
    robot,
    title: `MatPilot: forward ${WAY_DISTANCE_MM} mm, then turn right ${WAY_TURN_DEG} degrees`,
    config: [`DISTANCE_MM = ${WAY_DISTANCE_MM}`, `TURN_DEGREES = ${WAY_TURN_DEG}  # to the right`],
    main: ['robot.straight(DISTANCE_MM)', 'wait(1000)', 'robot.turn(TURN_DEGREES)'],
    waits: true,
    startDelayMs: 1000,
  });
}
