/**
 * The "Where am I" blocks (ADR 0027, step 17b): the robot keeps track of where it is on the mat
 * all the time, as a navigator does, and corrects itself at the mat's black lines.
 *
 * - "keep track of where I am: start at x … y … facing …": the navigator starts (or starts again)
 *   from this place. Facing is in degrees on the mat, as on the Mats page: 0° to the right, 90° up.
 * - "a line at x = … mm" and "a line at y = … mm": black lines whose place is known (D3). ADR
 *   0021's mat lines keep only their colours, so the program says where its lines are.
 * - "where I am: x / y / facing": the estimate, in mm and degrees.
 * - "drive to x … y …" and "turn to face …°": moves by the estimate.
 *
 * The navigator is a task beside the program, as the "when" blocks are (ADR 0025): a program with
 * one of these blocks runs with `run_task`, and `navigator()` joins `main()` in
 * `multitask(…, race=True)`, so it stops when the program ends. Every 10 ms it adds the distance
 * the wheels drove in the direction of the gyro's heading (D2: the start block turns on
 * `use_gyro(True)`, so the drive base steers by the gyro too). When a colour sensor first sees a
 * black line, it works out where that sensor is; if a known line is within NAV_GATE_MM of it, it
 * moves x (a line at x) or y so that the sensor is at the line's near edge, else it ignores the
 * crossing (D4). It prints `@nav` lines, the same on the hub and in the simulation:
 *
 *     @nav 512 300 90       where it thinks it is, as it starts and every NAV_REPORT_MS: x, y
 *                           (mm), facing (°)
 *     @nav fix x 600 -12 588 410   a correction at the line at x = 600: x moved by −12 mm, to
 *                                  588; where it thinks it is now (x, y)
 *     @nav far 702 455      a crossing ignored: no known line near where the sensor thought it was
 *     @nav along 1003 640   a crossing ignored: the only known line near was one the robot drives
 *                           along, where the sensor thought it was
 *
 * Where the colour sensors are comes from the program's robot (the Robots page): its colour
 * sensors that face down. A program without one keeps track without corrections, and says so.
 *
 * Pybricks facts, cited at v4.1.3 in ./pybricks.ts: hub.imu.heading() is positive clockwise, so
 * the navigator negates it for the mat's counter-clockwise degrees; DriveBase.use_gyro(True) makes
 * the drive base's heading the gyro's; DriveBase.distance() is read at once. ./from-python/reader.ts
 * reads the blocks' Python back.
 */
import type * as Blockly from 'blockly/core';
import { Order, pythonGenerator } from 'blockly/python';
import { icon } from './fields/images';
import {
  INDENT,
  NAV,
  arg,
  helper,
  hubName,
  needImport,
  needLine,
  needNavigator,
  robotName,
} from './generator-context';
import { LINE_NAMES, seesLineHelper } from '../robots/line-program';
import type { RobotProfile } from '../robots/profile';

export const NAV_BLOCKS = {
  start: 'mp_nav_start',
  line: 'mp_nav_line',
  where: 'mp_nav_where',
  driveTo: 'mp_nav_drive_to',
  face: 'mp_nav_face',
} as const;

export const NAV_STYLE = 'mp_nav_blocks';

/** A crossing is used only when the robot thinks a known line is this near the sensor, mm (D4). */
export const NAV_GATE_MM = 80;
/** The mat's black lines are taken to be this wide, mm: WRO's. */
export const NAV_LINE_WIDTH_MM = 20;
/** How often the navigator prints where it thinks it is, ms. */
export const NAV_REPORT_MS = 200;
/**
 * A line puts the robot right only when the sensor that saw it was crossing it at least this
 * squarely: the share of the sensor's movement across the line (0.5 is within 60° of straight
 * across). Moving along a line it straddles, a sensor slips on and off it, which says little; the
 * sensor's own movement tells a turn on the spot from a drive (found in 17d).
 */
export const NAV_ACROSS = 0.5;
/** How often it looks, ms: the "when" block's 10 ms. */
export const NAV_POLL_MS = 10;
/** "drive to" stops trying once it is this near, by the estimate, mm. */
export const NAV_NEAR_MM = 10;

/** The `@nav` lines' first word. */
export const NAV_LINE_PREFIX = '@nav';

const NUMBER = (name: string) => ({ type: 'input_value', name, check: 'Number' });

export const NAV_BLOCK_DEFINITIONS = [
  {
    type: NAV_BLOCKS.start,
    message0: '%1 keep track of where I am: start at x %2 mm y %3 mm facing %4 °',
    args0: [icon('compass'), NUMBER('X'), NUMBER('Y'), NUMBER('FACING')],
    previousStatement: null,
    nextStatement: null,
    inputsInline: true,
    style: NAV_STYLE,
    tooltip:
      'The robot works out where it is all the time, from how far its wheels drive and which way its gyro says it faces. Facing: 0° is to the right of the mat, 90° up. Use it again to say “I am here now”.',
  },
  {
    type: NAV_BLOCKS.line,
    message0: '%1 a line at %2 = %3 mm',
    args0: [
      icon('compass'),
      {
        type: 'field_dropdown',
        name: 'AXIS',
        options: [
          ['x', 'X'],
          ['y', 'Y'],
        ],
      },
      NUMBER('AT'),
    ],
    previousStatement: null,
    nextStatement: null,
    inputsInline: true,
    style: NAV_STYLE,
    tooltip:
      'A black line whose place you know: “x = 600” runs up the mat 600 mm from its left edge, “y = 300” runs across it 300 mm from the bottom. Each time a colour sensor crosses it, the robot corrects where it thinks it is.',
  },
  {
    type: NAV_BLOCKS.where,
    message0: '%1 where I am: %2',
    args0: [
      icon('compass'),
      {
        type: 'field_dropdown',
        name: 'WHAT',
        options: [
          ['x (mm)', 'X'],
          ['y (mm)', 'Y'],
          ['facing (°)', 'FACING'],
        ],
      },
    ],
    output: 'Number',
    inputsInline: true,
    style: NAV_STYLE,
    tooltip:
      'Where the robot thinks it is: mm from the mat’s left edge (x) or its bottom (y), or which way it faces (0° to the right, 90° up).',
  },
  {
    type: NAV_BLOCKS.driveTo,
    message0: '%1 drive to x %2 mm y %3 mm',
    args0: [icon('compass'), NUMBER('X'), NUMBER('Y')],
    previousStatement: null,
    nextStatement: null,
    inputsInline: true,
    style: NAV_STYLE,
    tooltip:
      'Turns to face the place, then drives to it, by where the robot thinks it is. If a line put it right on the way, it turns and drives the rest.',
  },
  {
    type: NAV_BLOCKS.face,
    message0: '%1 turn to face %2 °',
    args0: [icon('compass'), NUMBER('FACING')],
    previousStatement: null,
    nextStatement: null,
    inputsInline: true,
    style: NAV_STYLE,
    tooltip: 'Turns the shorter way until the robot faces this way: 0° to the right, 90° up.',
  },
];

/** A colour sensor the navigator watches: its port's device, and where it is on the robot. */
export interface NavSensor {
  readonly device: string;
  readonly port: string;
  /** Ahead of the wheels' axle (+) or behind (−), mm. */
  readonly aheadMm: number;
  /** To the left of the middle (+) or the right (−), mm. */
  readonly leftMm: number;
}

/** The robot's colour sensors that face down, which see the mat's lines. */
export function navSensors(robot: RobotProfile | null | undefined) {
  return (robot?.sensors ?? []).filter(
    (sensor) => sensor.type === 'color' && sensor.facing === 'down',
  );
}

/** The Config lines when the program uses the navigator. */
export function navConfig(): string[] {
  return [
    `${NAV.gate} = ${NAV_GATE_MM}  # a line corrects the robot only when it thinks the line is this near, mm`,
    `${NAV.width} = ${NAV_LINE_WIDTH_MM}  # how wide the mat's black lines are, mm`,
    `${NAV.report} = ${NAV_REPORT_MS}  # how often it prints where it thinks it is, ms`,
    `${NAV.across} = ${NAV_ACROSS}  # a line counts only when the sensor crosses it at least this squarely (its share of the way across)`,
  ];
}

const round = (value: number) => String(Math.round(value * 10) / 10);

/** The Setup lines: the colour sensors it watches, and where it thinks it is. */
export function navSetup(sensors: readonly NavSensor[]): string[] {
  const list = sensors.map(
    (sensor) => `(${sensor.device}, ${round(sensor.aheadMm)}, ${round(sensor.leftMm)})`,
  );
  return [
    `# Each colour sensor the navigator watches: mm ahead of the wheels, and to the left.`,
    `${NAV.sensors} = [${list.join(', ')}]`,
    `# Where the robot thinks it is: mm on the mat, and degrees (0 to the right, 90 up).`,
    `${NAV.state} = {'x': 0, 'y': 0, 'facing': 0, 'on': False, 'start': 0, 'gyro': 0, 'distance': 0}`,
    `${NAV.lines} = []`,
  ];
}

/** "keep track of where I am": the navigator starts from here. */
const startHelper = (robot: string, hub: string) => `def ${NAV.start}(x, y, facing):
    # The robot is here now: the navigator counts on from this place, by the gyro.
    ${robot}.use_gyro(True)
    ${NAV.state}['x'] = x
    ${NAV.state}['y'] = y
    ${NAV.state}['facing'] = facing
    ${NAV.state}['start'] = facing
    ${NAV.state}['gyro'] = ${hub}.imu.heading()
    ${NAV.state}['distance'] = ${robot}.distance()
    ${NAV.state}['on'] = True
    print('${NAV_LINE_PREFIX}', round(x), round(y), round(facing) % 360)`;

const lineHelper = () => `def ${NAV.line}(axis, at):
    # A black line whose place is known: up the mat at x = at, or across it at y = at.
    if (axis, at) not in ${NAV.lines}:
        ${NAV.lines}.append((axis, at))`;

/** Corrects the estimate at a line a sensor has just reached (D4). */
const fixHelper = () => `def ${NAV.fix}(px, py, mx, my):
    # A colour sensor has just reached a black line. (px, py) is where the robot thinks the sensor
    # is, and (mx, my) how far it thinks the sensor moved since the last look. Gives how far it
    # moved the robot (x, y), or 0 when it left the line out.
    moved = math.sqrt(mx * mx + my * my)
    best = None
    along = False
    for axis, at in ${NAV.lines}:
        off = (px if axis == 'x' else py) - at
        if abs(off) > ${NAV.gate}:
            continue
        toward = mx if axis == 'x' else my
        # A sensor moving along a line slips on and off it: that says little. Use lines it crosses.
        if moved > 0 and abs(toward) < ${NAV.across} * moved:
            along = True
        elif best is None or abs(off) < abs(best[2]):
            best = (axis, at, off, toward)
    if best is None:
        if along:
            print('${NAV_LINE_PREFIX} along', round(px), round(py))
        else:
            # No known line near: the robot is lost, or this was not one of the lines. Ignore it.
            print('${NAV_LINE_PREFIX} far', round(px), round(py))
        return 0
    axis, at, off, toward = best
    # The edge the sensor reached first: the near side, coming the way the sensor moves.
    if toward > 0 or (toward == 0 and off < 0):
        edge = at - ${NAV.width} / 2
    else:
        edge = at + ${NAV.width} / 2
    # It reached the edge some time since the last look: on average, half the way it moved since.
    shift = edge + toward / 2 - (px if axis == 'x' else py)
    ${NAV.state}[axis] += shift
    print('${NAV_LINE_PREFIX} fix', axis, at, round(shift), round(${NAV.state}['x']), round(${NAV.state}['y']))
    return (shift, 0) if axis == 'x' else (0, shift)`;

/** The navigator itself: a task beside the program. */
const taskHelper = (robot: string, hub: string) => `async def ${NAV.task}():
    # Every 10 ms: how far the wheels drove, in the direction the gyro says (ADR 0027).
    seen = [False for each in ${NAV.sensors}]
    last = [None for each in ${NAV.sensors}]
    since = 0
    while True:
        if ${NAV.state}['on']:
            facing = ${NAV.state}['start'] - (${hub}.imu.heading() - ${NAV.state}['gyro'])
            distance = ${robot}.distance()
            moved = distance - ${NAV.state}['distance']
            ${NAV.state}['distance'] = distance
            middle = math.radians((${NAV.state}['facing'] + facing) / 2)
            ${NAV.state}['x'] += moved * math.cos(middle)
            ${NAV.state}['y'] += moved * math.sin(middle)
            ${NAV.state}['facing'] = facing
            c = math.cos(math.radians(facing))
            s = math.sin(math.radians(facing))
            for i in range(len(${NAV.sensors})):
                sensor, ahead, left = ${NAV.sensors}[i]
                # Where the robot thinks this sensor is now.
                px = ${NAV.state}['x'] + ahead * c - left * s
                py = ${NAV.state}['y'] + ahead * s + left * c
                dark = await ${LINE_NAMES.seesLine}(sensor)
                if dark and not seen[i] and last[i] is not None:
                    shift = ${NAV.fix}(px, py, px - last[i][0], py - last[i][1])
                    if shift:
                        # Every sensor moved with the robot: so did where it last was.
                        last = [None if each is None else (each[0] + shift[0], each[1] + shift[1]) for each in last]
                        px += shift[0]
                        py += shift[1]
                seen[i] = dark
                last[i] = (px, py)
            since += ${NAV_POLL_MS}
            if since >= ${NAV.report}:
                since = 0
                print('${NAV_LINE_PREFIX}', round(${NAV.state}['x']), round(${NAV.state}['y']), round(${NAV.state}['facing']) % 360)
        await wait(${NAV_POLL_MS})`;

/** "turn to face": the shorter way, by the estimate. */
const faceHelper = (robot: string) => `def ${NAV.face}(facing):
    # Turns the shorter way until the robot faces this way (Pybricks turns clockwise).
    ${robot}.turn(-((facing - ${NAV.state}['facing'] + 180) % 360 - 180))`;

/** "drive to": face the place, drive to it; once more if a line put the robot right on the way. */
const driveToHelper = (robot: string) => `def ${NAV.driveTo}(x, y):
    # Faces the place, then drives to it, by where the robot thinks it is.
    for each in range(2):
        dx = x - ${NAV.state}['x']
        dy = y - ${NAV.state}['y']
        if math.sqrt(dx * dx + dy * dy) < ${NAV_NEAR_MM}:
            return
        ${NAV.face}(math.degrees(math.atan2(dy, dx)))
        # Turning on the spot moves it a little: measure again before driving.
        dx = x - ${NAV.state}['x']
        dy = y - ${NAV.state}['y']
        ${robot}.straight(math.sqrt(dx * dx + dy * dy))`;

const whereHelper = (what: 'x' | 'y' | 'facing') => {
  const name = what === 'x' ? NAV.x : what === 'y' ? NAV.y : NAV.facing;
  const words =
    what === 'x'
      ? 'mm from the mat’s left edge'
      : what === 'y'
        ? 'mm from the mat’s bottom edge'
        : 'degrees: 0 to the right, 90 up';
  const value =
    what === 'facing' ? `round(${NAV.state}['facing']) % 360` : `round(${NAV.state}['${what}'])`;
  return [
    name,
    `def ${name}():\n${INDENT}# Where the robot thinks it is: ${words}.\n${INDENT}return ${value}`,
  ] as const;
};

/** Everything every navigator block needs: the task, the gyro, the drive base, the lines. */
function navigator(block: Blockly.Block, start = false): string {
  needNavigator(block.id, start);
  needImport('math');
  needLine(false);
  helper(LINE_NAMES.seesLine, seesLineHelper());
  const robot = robotName(block);
  const hub = hubName();
  helper(NAV.start, startHelper(robot, hub));
  helper(NAV.fix, fixHelper());
  helper(NAV.task, taskHelper(robot, hub));
  return robot;
}

let registered = false;

export function registerNavigatorGenerators(): void {
  if (registered) return;
  registered = true;
  const forBlock = pythonGenerator.forBlock;
  forBlock[NAV_BLOCKS.start] = (block) => {
    navigator(block, true);
    return `${NAV.start}(${arg(block, 'X')}, ${arg(block, 'Y')}, ${arg(block, 'FACING')})\n`;
  };
  forBlock[NAV_BLOCKS.line] = (block) => {
    navigator(block);
    helper(NAV.line, lineHelper());
    const axis = block.getFieldValue('AXIS') === 'Y' ? 'y' : 'x';
    return `${NAV.line}('${axis}', ${arg(block, 'AT')})\n`;
  };
  forBlock[NAV_BLOCKS.where] = (block) => {
    navigator(block);
    const what = block.getFieldValue('WHAT') as string;
    const [name, code] = whereHelper(what === 'Y' ? 'y' : what === 'FACING' ? 'facing' : 'x');
    helper(name, code);
    return [`${name}()`, Order.FUNCTION_CALL];
  };
  forBlock[NAV_BLOCKS.face] = (block) => {
    const robot = navigator(block);
    helper(NAV.face, faceHelper(robot));
    return `${NAV.face}(${arg(block, 'FACING')})\n`;
  };
  forBlock[NAV_BLOCKS.driveTo] = (block) => {
    const robot = navigator(block);
    helper(NAV.face, faceHelper(robot));
    helper(NAV.driveTo, driveToHelper(robot));
    return `${NAV.driveTo}(${arg(block, 'X')}, ${arg(block, 'Y')})\n`;
  };
}
