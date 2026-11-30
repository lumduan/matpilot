/**
 * Finding the robot's place on the mat with its colour sensor (ADR 0021): the Python helpers that
 * the simple blocks "set the line", "move … until … sees …" and "follow the line" call, shared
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
} as const;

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
