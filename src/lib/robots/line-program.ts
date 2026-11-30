/**
 * Finding the robot's place on the mat with its colour sensor (ADR 0021): the Python helpers that
 * the simple blocks "set the line", "move … until … sees …", "follow the line", "follow the line
 * between …" and "line up on the line" call, shared
 * with a path drawn on the Mats page (../mats/path.ts), so both make the same program.
 *
 * Pybricks names they use, at pybricks-micropython v4.1.3
 * (FW = https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/):
 * - DriveBase.drive(speed, turn_rate) keeps driving until another command (it calls "drive
 *   forever"): FW pybricks/robotics/pb_type_drivebase.c#L295-L312; DriveBase.distance() in mm:
 *   #L342-L351; DriveBase.brake(): #L314-L326; DriveBase.settings() with no arguments returns
 *   (straight_speed, straight_acceleration, turn_rate, turn_acceleration): #L404-L447.
 * - ColorSensor.reflection() in %: FW pybricks/pupdevices/pb_type_pupdevices_colorsensor.c
 *   #L44-L51; ColorSensor.color(): #L112-L124. Black is not among the colours color() detects by
 *   default (FW lib/pbio/src/color/color_map.c#L50-L57), so the line is found with reflection():
 *   below the halfway point between the line's reading and the mat's (above it, for a line lighter
 *   than the mat).
 * - Color members: FW pybricks/parameters/pb_type_color.c#L143-L160.
 * - hub.speaker.beep(frequency, duration): FW pybricks/common/pb_type_speaker.c#L93-L119.
 * - wait(time) in ms: FW pybricks/tools/pb_module_tools.c#L69-L105.
 *
 * What a sensor reads on a printed line depends on the print, the room's light and the sensor's
 * height, so the two readings are the child's: measured on the real mat, or estimated from the
 * mat's picture on the Mats page (ADR 0021, section 2).
 */

/** The Python names the helpers define (reserved, so user variables never take one). */
export const LINE_NAMES = {
  setLine: 'set_line',
  seesLine: 'sees_line',
  untilLine: 'drive_until_line',
  untilColor: 'drive_until_color',
  threshold: 'line_threshold',
  dark: 'line_is_dark',
  searchMm: 'LINE_SEARCH_MM',
  follow: 'follow_line',
  followUntil: 'follow_line_until',
  steer: 'steer_on_line',
  followSpeed: 'FOLLOW_SPEED_MM_S',
  followGain: 'FOLLOW_GAIN',
  lineUp: 'line_up',
  lineUpSpeed: 'LINE_UP_SPEED',
  lineUpGain: 'LINE_UP_GAIN',
  lineError: 'line_error',
  between: 'follow_between',
  betweenUntil: 'follow_between_until',
  steerBetween: 'steer_between',
  betweenGain: 'BETWEEN_GAIN',
} as const;

/** How fast each wheel turns while lining up on a line, °/s (slow, so it stops close to the edge). */
export const LINE_UP_SPEED_DEFAULT_DEG_S = 150;

/** How fast the robot follows a line, mm/s (ADR 0021, D8: one sensor on one edge). */
export const FOLLOW_SPEED_DEFAULT_MM_S = 150;

/** Which edge of the line the sensor follows, seen the way the robot drives: 1 left, -1 right. */
export const LINE_EDGES = ['LEFT', 'RIGHT'] as const;
export type LineEdge = (typeof LINE_EDGES)[number];
export const edgeNumber = (edge: LineEdge) => (edge === 'LEFT' ? 1 : -1);

/** A black line on a white mat, until "set the line" says otherwise, in %. */
export const DEFAULT_LINE = { onLine: 10, onMat: 90 } as const;

/** How far "move … until … sees …" searches before it stops, mm. */
export const LINE_SEARCH_DEFAULT_MM = 1500;

/** What "move … until … sees …" can look for: the line, or one of color()'s default colours. */
export const LINE_TARGETS = ['LINE', 'RED', 'YELLOW', 'GREEN', 'BLUE', 'WHITE'] as const;
export type LineTarget = (typeof LINE_TARGETS)[number];

const N = LINE_NAMES;

/** The Config line: how far a search goes. */
export const lineConfig = (searchMm = LINE_SEARCH_DEFAULT_MM) =>
  `${N.searchMm} = ${Math.round(searchMm)}  # a search for the line stops after this, mm`;

/** The Setup lines: the line's threshold until "set the line" runs. */
export const lineSetup = (): string[] => [
  `${N.threshold} = ${(DEFAULT_LINE.onLine + DEFAULT_LINE.onMat) / 2}`,
  `${N.dark} = True`,
];

export const setLineHelper = () => `def ${N.setLine}(on_line, on_mat):
    # What the colour sensor reads on the line and on the mat beside it, in %.
    global ${N.threshold}, ${N.dark}
    ${N.threshold} = (on_line + on_mat) / 2
    ${N.dark} = on_line < on_mat`;

export const seesLineHelper = () => `def ${N.seesLine}(sensor):
    # Over the line: darker than halfway between the line and the mat (lighter, for a light line).
    if ${N.dark}:
        return sensor.reflection() < ${N.threshold}
    return sensor.reflection() > ${N.threshold}`;

/** The part both searches share: drive, look, give up after LINE_SEARCH_MM. */
const search = (
  robot: string,
  hub: string,
  name: string,
  args: string,
  found: string,
  what: string,
) =>
  `def ${name}(${args}):
    # Drives straight (direction 1 forward, -1 backward) until the sensor sees ${what}.
    start = ${robot}.distance()
    ${robot}.drive(direction * ${robot}.settings()[0], 0)
    while not ${found}:
        if abs(${robot}.distance() - start) > ${N.searchMm}:
            ${robot}.brake()
            print('Nothing found within', ${N.searchMm}, 'mm: stopped.')
            ${hub}.speaker.beep(300, 300)
            return False
        wait(5)
    ${robot}.brake()
    return True`;

export const untilLineHelper = (robot: string, hub: string) =>
  search(robot, hub, N.untilLine, 'sensor, direction', `${N.seesLine}(sensor)`, 'the line');

export const untilColorHelper = (robot: string, hub: string) =>
  search(
    robot,
    hub,
    N.untilColor,
    'sensor, direction, color',
    'sensor.color() == color',
    'the colour',
  );

/**
 * The Config lines of a line follower: its speed, and its steering strength worked out from the
 * speed (ADR 0021, D8), so a faster robot steers harder. Degrees per second of turning for each
 * % the sensor reads off the halfway point; chosen on the page's simulation, to be checked on the
 * real mat (docs/compatibility.md).
 */
export const followConfig = (speedMmS = FOLLOW_SPEED_DEFAULT_MM_S): string[] => [
  `${N.followSpeed} = ${Math.round(speedMmS)}  # how fast the robot follows a line, mm/s`,
  `${N.followGain} = ${N.followSpeed} / 100  # how hard it steers back to the line's edge`,
];

/**
 * One step of following: steer towards the line's edge, harder the further the reading is from
 * the halfway point. `edge` 1 follows the line's left edge (the line on the sensor's right, seen
 * the way the robot drives), -1 its right edge. Pybricks turns clockwise for a positive turn rate
 * (cited in ../blocks/pybricks.ts), so on the left edge a darker reading turns the robot left.
 */
export const steerHelper = (robot: string) => `def ${N.steer}(sensor, edge):
    # One step: steer back to the line's edge, harder the further off it the sensor reads.
    error = sensor.reflection() - ${N.threshold}
    if not ${N.dark}:
        error = -error
    ${robot}.drive(${N.followSpeed}, edge * ${N.followGain} * error)
    wait(10)`;

export const followHelper = (robot: string) => `def ${N.follow}(sensor, edge, mm):
    # Follows the line's edge (1 its left edge, -1 its right) with the sensor, for mm millimetres.
    start = ${robot}.distance()
    while abs(${robot}.distance() - start) < mm:
        ${N.steer}(sensor, edge)
    ${robot}.brake()`;

export const followUntilHelper = (
  robot: string,
  hub: string,
) => `def ${N.followUntil}(sensor, edge, other):
    # Follows the line's edge until the other sensor sees a line it was not already on.
    start = ${robot}.distance()
    away = not ${N.seesLine}(other)
    while not (away and ${N.seesLine}(other)):
        if not ${N.seesLine}(other):
            away = True
        if abs(${robot}.distance() - start) > ${N.searchMm}:
            ${robot}.brake()
            print('No crossing line within', ${N.searchMm}, 'mm: stopped.')
            ${hub}.speaker.beep(300, 300)
            return False
        ${N.steer}(sensor, edge)
    ${robot}.brake()
    return True`;

/** How hard each wheel heads for the edge, °/s per % off the halfway point (the page's simulation). */
export const LINE_UP_GAIN_DEFAULT = 4;

/** The Config lines of "line up on the line": each wheel's top speed, and how hard it heads for the edge. */
export const lineUpConfig = (
  speedDegS = LINE_UP_SPEED_DEFAULT_DEG_S,
  gain = LINE_UP_GAIN_DEFAULT,
): string[] => [
  `${N.lineUpSpeed} = ${Math.round(speedDegS)}  # each wheel's top speed while lining up, deg/s`,
  `${N.lineUpGain} = ${gain}  # how hard each wheel heads for the line's edge`,
];

/**
 * "line up on the line" (ADR 0021, 14c): each wheel moves towards the line's edge, slower as the
 * colour sensor on its own side reads nearer the halfway point, and back if it goes over, until
 * both sensors have read the edge for 50 ms: the robot ends square to the line. (Stopping each
 * wheel when its sensor first sees the line left the robot about 4° off square from a 15° start
 * on the page's simulation: the stopped side's sensor slides off the edge as the robot pivots.)
 * `left` and `right` are the drive base's wheel motors as the program names them.
 * Motor.run(speed) runs until another command and Motor.brake() brakes (FW
 * pybricks/common/pb_type_motor.c#L263-L274, #L186-L192 at the commit above); Motor.run first
 * stops the drive base that uses the motor (FW lib/pbio/src/servo.c#L603-L607, in
 * pbio_servo_run_time_common, which run() uses: #L630-L633), and so does brake()
 * (FW lib/pbio/src/dcmotor.c#L214-L226). After it, the drive base counts again from here
 * (DriveBase.reset, cited in ./wall-program.ts).
 */
export const lineUpHelper = (left: string, right: string, robot: string, hub: string) =>
  `def ${N.lineUp}(left_sensor, right_sensor, direction):
    # Each wheel moves (1 forward, -1 backward) towards the line's edge under the sensor on its
    # own side, slower as it gets near and back if it goes over, until both are on the edge.
    start = ${robot}.distance()
    settled = 0
    steps = 0
    while settled < 10:
        left_error = ${N.lineError}(left_sensor)
        right_error = ${N.lineError}(right_sensor)
        ${left}.run(direction * max(-${N.lineUpSpeed}, min(${N.lineUpSpeed}, ${N.lineUpGain} * left_error)))
        ${right}.run(direction * max(-${N.lineUpSpeed}, min(${N.lineUpSpeed}, ${N.lineUpGain} * right_error)))
        if abs(left_error) < 10 and abs(right_error) < 10:
            settled += 1
        else:
            settled = 0
        if abs(${robot}.distance() - start) > ${N.searchMm}:
            ${left}.brake()
            ${right}.brake()
            print('No line for both sensors within', ${N.searchMm}, 'mm: stopped.')
            ${hub}.speaker.beep(300, 300)
            return False
        steps += 1
        if steps > ${LINE_UP_MAX_STEPS}:
            # About 6 s without settling: the sensors rock across the edge.
            ${left}.brake()
            ${right}.brake()
            print('Could not settle on the line edge: stopped.')
            ${hub}.speaker.beep(300, 300)
            return False
        wait(5)
    ${left}.brake()
    ${right}.brake()
    ${robot}.reset()
    return True`;

/**
 * "line up on the line" gives up after this many 5 ms steps (about 6 s) if the sensors never read
 * the edge together: a sharp printed edge can make them rock across it (found by the blocks'
 * tests with a dark grey line).
 */
export const LINE_UP_MAX_STEPS = 1200;

/** How far a sensor reads from the halfway point, positive on the mat's side. */
export const lineErrorHelper = () => `def ${N.lineError}(sensor):
    # How far the reading is from halfway between the line and the mat: positive on the mat.
    error = sensor.reflection() - ${N.threshold}
    return error if ${N.dark} else -error`;

/**
 * Following with two colour sensors, the line between them (ADR 0021, amendment of 2026-11-30):
 * the robot steers so both sensors read the same, which keeps the line in the middle.
 *
 * Chosen on the page's simulation of the WRO 2026 Junior mat (20 mm lines, 40 mm white bands),
 * with reading noise, uneven light and mismatched sensors (ADR 0021, the amendment's experiment):
 * - the steering strength, BETWEEN_GAIN = FOLLOW_SPEED_MM_S / 200, held steady at 150 to
 *   400 mm/s on straights, a curve and an S-bend;
 * - a "D" term (how fast the reading changes) helped only at 300 mm/s and above, and a little, so
 *   it is left out;
 * - the sensors are best about 1.5 times the line's width apart (30 to 35 mm for a 20 mm line):
 *   more than twice the width, the robot weaves.
 * These are to be checked on the real mat (docs/compatibility.md).
 */
export const betweenConfig = (): string =>
  `${N.betweenGain} = ${N.followSpeed} / 200  # how hard it steers to keep the line between the sensors`;

/** One step: steer so both sensors read alike, the line between them. */
export const steerBetweenHelper = (
  robot: string,
) => `def ${N.steerBetween}(left_sensor, right_sensor):
    # One step: steer so both sensors read alike, which keeps the line between them.
    error = ${N.lineError}(left_sensor) - ${N.lineError}(right_sensor)
    ${robot}.drive(${N.followSpeed}, ${N.betweenGain} * error)
    wait(10)`;

export const followBetweenHelper = (
  robot: string,
) => `def ${N.between}(left_sensor, right_sensor, mm):
    # Follows the line between the two sensors for mm millimetres.
    start = ${robot}.distance()
    while abs(${robot}.distance() - start) < mm:
        ${N.steerBetween}(left_sensor, right_sensor)
    ${robot}.brake()`;

/**
 * Until both sensors see the line together: a crossing line or a junction, which it was not
 * already on. (On the page's simulation it stopped at the first junction both ways; a follower
 * that goes on into a junction where the lines split ahead takes a branch, so stop there and
 * drive through.)
 */
export const followBetweenUntilHelper = (
  robot: string,
  hub: string,
) => `def ${N.betweenUntil}(left_sensor, right_sensor):
    # Follows the line between the two sensors until both see a line together: a crossing.
    start = ${robot}.distance()
    away = not (${N.seesLine}(left_sensor) and ${N.seesLine}(right_sensor))
    while not (away and ${N.seesLine}(left_sensor) and ${N.seesLine}(right_sensor)):
        if not (${N.seesLine}(left_sensor) and ${N.seesLine}(right_sensor)):
            away = True
        if abs(${robot}.distance() - start) > ${N.searchMm}:
            ${robot}.brake()
            print('No crossing line within', ${N.searchMm}, 'mm: stopped.')
            ${hub}.speaker.beep(300, 300)
            return False
        ${N.steerBetween}(left_sensor, right_sensor)
    ${robot}.brake()
    return True`;

/** The sensors' spacing against the line's width: the best is about 1.5 times (see above). */
export function spacingAdvice(spacingMm: number, lineWidthMm: number): string | null {
  const best = `${Math.round(lineWidthMm * 1.5)} to ${Math.round(lineWidthMm * 1.75)} mm`;
  if (spacingMm > lineWidthMm * 2) {
    return `The two sensors are ${Math.round(spacingMm)} mm apart, more than twice the line’s ${Math.round(lineWidthMm)} mm: the robot may weave. About ${best} apart suits this line.`;
  }
  if (spacingMm < lineWidthMm) {
    return `The two sensors are only ${Math.round(spacingMm)} mm apart, less than the line’s ${Math.round(lineWidthMm)} mm: the robot may swing on curves. About ${best} apart suits this line.`;
  }
  return null;
}

/** A line's width when it has not been measured from the mat's picture, mm. */
export const LINE_WIDTH_DEFAULT_MM = 20;
