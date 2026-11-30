/**
 * Squaring up on the wall (ADR 0021, step 14a): the Python helper the simple block "square up on
 * the wall" calls, shared with a path drawn on the Mats page (../mats/path.ts).
 *
 * The robot pushes both wheels towards the wall for a time (D6), each with Motor.dc(), so each
 * wheel pushes until the wall stops it and the robot comes to lie flat against the wall; then it
 * brakes and resets the drive base, so the moves after it start from a known heading.
 *
 * Pybricks names it uses, at pybricks-micropython v4.1.3
 * (FW = https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/):
 * - Motor.dc(duty): a voltage worked out from the duty percentage, not a speed:
 *   FW pybricks/common/pb_type_motor.c#L164-L176; Motor.brake(): #L186-L192. dc() and brake()
 *   first stop the drive base that uses the motor: FW lib/pbio/src/dcmotor.c#L214-L226; the
 *   sign follows the motor's positive direction: FW lib/pbio/src/dcmotor.c#L188-L191.
 * - DriveBase.reset(distance=0, angle=0) stops the motors, sets the distance and angle it reports
 *   from now on and, when the drive base uses the gyro, the hub's heading too:
 *   FW pybricks/robotics/pb_type_drivebase.c#L46-L58, FW lib/pbio/src/drivebase.c#L893-L936.
 * - wait(time) in ms: FW pybricks/tools/pb_module_tools.c#L69-L105.
 *
 * NOT a Pybricks fact: that the robot lies flat against the wall is mechanics (a flat back or a
 * bumper, the push, the wheels' grip). It is checked on the real mat (docs/compatibility.md).
 */

export const WALL_NAMES = {
  square: 'square_on_wall',
  push: 'WALL_PUSH',
} as const;

/** How hard the wheels push against the wall, % duty (ADR 0021, D6). */
export const WALL_PUSH_DEFAULT = 40;
/** How long they push by default, s (D6). */
export const WALL_SECONDS_DEFAULT = 1;

/** The Config line: how hard the wheels push. */
export const wallConfig = (push = WALL_PUSH_DEFAULT) =>
  `${WALL_NAMES.push} = ${Math.round(push)}  # how hard the wheels push against the wall, % duty`;

/**
 * The helper. `left`, `right` and `robot` are the drive base's motors and the drive base, as the
 * program names them; `direction` is 1 forward, -1 backward.
 */
export const squareOnWallHelper = (left: string, right: string, robot: string) =>
  `def ${WALL_NAMES.square}(direction, ms):
    # Both wheels push towards the wall (1 forward, -1 backward) for ms, so the robot lies flat
    # against it; then it brakes and the drive base starts counting again from here.
    ${left}.dc(direction * ${WALL_NAMES.push})
    ${right}.dc(direction * ${WALL_NAMES.push})
    wait(ms)
    ${left}.brake()
    ${right}.brake()
    ${robot}.reset()`;
