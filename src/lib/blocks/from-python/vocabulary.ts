/**
 * What the Python editor suggests while typing, and what it shows when the pointer rests on a name
 * (ADR 0014): the Python each block makes, explained in plain words, with the block it becomes.
 * The units are the ones the blocks themselves show; the Pybricks calls are cited in
 * ../pybricks.ts. Each word's example is read back into its block by ./vocabulary.test.ts, so the
 * list cannot drift from what the converter accepts.
 */
import { XBOX_BUTTONS } from '../../controller/xbox';
import { DEFAULT_LINE, LINE_NAMES as LINE } from '../../robots/line-program';
import { WALL_NAMES as WALL } from '../../robots/wall-program';
import { LISTS, LIST_BLOCKS } from '../names';
import { shownName, type NamesShown } from '../names-shown';
import { LIGHTS } from '../generator-context';
import {
  BUTTON_OPTIONS,
  ICON_OPTIONS,
  LIGHT_COLOR_OPTIONS,
  PORTS,
  SENSOR_COLOR_OPTIONS,
  STALL_STRENGTH_DEFAULT,
  THEN_OPTIONS,
  type DeviceType,
} from '../pybricks';

export type WordKind =
  'function' | 'method' | 'variable' | 'constant' | 'keyword' | 'namespace' | 'property';

export interface Word {
  /** What is typed: `straight` after `robot.`, or `print` on its own. */
  readonly label: string;
  /** What goes into the editor; `${...}` marks a place to type next (a CodeMirror snippet). */
  readonly insert: string;
  readonly kind: WordKind;
  /** The shape of the call, shown next to the name: `(distance_mm)`. */
  readonly detail: string;
  /** What it does, in plain words. */
  readonly info: string;
  /** A line of Python that becomes the block (empty for names that are not a block alone). */
  readonly example: string;
  /** The block it becomes, as the block reads. */
  readonly block: string;
  /** That block's type, for the tests. */
  readonly blockType: string;
  /** Shown before others: the words a beginner needs most. */
  readonly boost?: number;
}

/** The names of this program, for suggestions: variables, devices, functions, tabs. */
export interface ProgramNames {
  /** The open tab's variables. */
  readonly variables: readonly string[];
  /** The open tab's lists (../lists.ts). */
  readonly lists: readonly string[];
  /** Shared variables (the blocks with a globe), by Python name. */
  readonly shared: readonly string[];
  /** Devices set up in main. */
  readonly devices: readonly { readonly name: string; readonly type: DeviceType }[];
  /** Functions this tab may call: its own (tab null) and other tabs' (`tab.name`). */
  readonly functions: readonly {
    readonly name: string;
    /** What the child calls it. */
    readonly own: string;
    readonly inputs: readonly { readonly name: string; readonly own: string }[];
    readonly tab: string | null;
  }[];
  /** The other tabs with functions, which this tab may use as `tab.function()`. */
  readonly tabs: readonly string[];
  /** What the child calls the variables, lists and devices (../names-shown.ts). */
  readonly own: NamesShown;
}

export const NO_NAMES: ProgramNames = {
  variables: [],
  lists: [],
  shared: [],
  devices: [],
  functions: [],
  tabs: [],
  own: new Map(),
};

const word = (
  label: string,
  kind: WordKind,
  detail: string,
  info: string,
  example: string,
  block: string,
  blockType: string,
  insert: string = label,
  boost?: number,
): Word => ({
  label,
  insert,
  kind,
  detail,
  info,
  example,
  block,
  blockType,
  ...(boost === undefined ? {} : { boost }),
});

const namespace = (label: string, info: string, boost?: number): Word =>
  word(label, 'namespace', '', info, '', '', '', label, boost);

// --- On its own (no dot before) ---------------------------------------------------------------

const TOP: readonly Word[] = [
  word(
    'print',
    'function',
    '(value)',
    'Shows a value (a number or text) in the Monitor.',
    "print('hello')",
    'print …',
    'mp_print',
    'print(${value})',
    3,
  ),
  word(
    'print (plot)',
    'function',
    '("name:", value)',
    'Draws a value as a line called “name” in the Plotter. The name ends with a colon.',
    'print("speed:", 50)',
    'plot name = …',
    'mp_plot',
    'print("${name}:", ${value})',
  ),
  word(
    'wait',
    'function',
    '(milliseconds)',
    'Waits before the next line. 1000 milliseconds are 1 second.',
    'wait(1000)',
    'wait … seconds',
    'mp_wait_seconds',
    'wait(${1000})',
    3,
  ),
  namespace(
    'robot',
    'The robot’s two wheel motors together (their ports are in Config). Type robot. to drive.',
    3,
  ),
  namespace('hub', 'The hub: its button light, its 5×5 lights, speaker, buttons and tilt.', 3),
  namespace('timer', 'A stopwatch in milliseconds, from the start of the program.'),
  namespace(
    'radio',
    'The hub’s radio: messages to and from the other robot (the Messages blocks).',
  ),
  word(
    'drive_with_steering',
    'function',
    '(steering)',
    'Starts the robot driving in a curve: -100 spins left, 0 goes straight, 100 spins right. It keeps going until robot.brake().',
    'drive_with_steering(30)',
    'start moving, steering …',
    'mp_move_start_steering',
    'drive_with_steering(${30})',
  ),
  word(
    'nav_start',
    'function',
    '(x, y, facing)',
    'Keeps track of where the robot is, like a navigator, starting from here: x and y in mm on the mat, facing in degrees (0 to the right, 90 up). It turns on the gyro. Use it again to say “I am here now”.',
    'nav_start(200, 300, 0)',
    'keep track of where I am: start at …',
    'mp_nav_start',
    'nav_start(${200}, ${300}, ${0})',
  ),
  word(
    'nav_line',
    'function',
    "('x', at)",
    "A black line whose place you know, for the navigator: nav_line('x', 600) runs up the mat 600 mm from its left edge, nav_line('y', 300) across it 300 mm from the bottom.",
    "nav_line('x', 600)",
    'a line at … = … mm',
    'mp_nav_line',
    "nav_line('${x}', ${600})",
  ),
  word(
    'nav_drive_to',
    'function',
    '(x, y)',
    'Turns to face the place and drives to it, by where the navigator thinks the robot is (mm on the mat).',
    'nav_drive_to(800, 300)',
    'drive to x … y …',
    'mp_nav_drive_to',
    'nav_drive_to(${800}, ${300})',
  ),
  word(
    'nav_face',
    'function',
    '(facing)',
    'Turns the shorter way until the robot faces this way: 0° to the right of the mat, 90° up.',
    'nav_face(90)',
    'turn to face …°',
    'mp_nav_face',
    'nav_face(${90})',
  ),
  word(
    'nav_x',
    'function',
    '()',
    'Where the navigator thinks the robot is: mm from the mat’s left edge.',
    'print(nav_x())',
    'where I am: x',
    'mp_nav_where',
    'nav_x()',
  ),
  word(
    'nav_y',
    'function',
    '()',
    'Where the navigator thinks the robot is: mm from the mat’s bottom edge.',
    'print(nav_y())',
    'where I am: y',
    'mp_nav_where',
    'nav_y()',
  ),
  word(
    'nav_facing',
    'function',
    '()',
    'Which way the navigator thinks the robot faces, in degrees: 0 to the right of the mat, 90 up.',
    'print(nav_facing())',
    'where I am: facing',
    'mp_nav_where',
    'nav_facing()',
  ),
  word(
    LISTS.add,
    'function',
    '(route, thing)',
    'Puts a thing at the end of the list. The first one makes the list.',
    `${LISTS.add}(route, 90)`,
    'add … to …',
    LIST_BLOCKS.add,
    `${LISTS.add}(\${route}, \${90})`,
  ),
  word(
    LISTS.item,
    'function',
    '(route, place)',
    'The thing at this place in the list. The first one is 1.',
    `${LISTS.add}(route, 90)\nprint(${LISTS.item}(route, 1))`,
    'item … of …',
    LIST_BLOCKS.item,
    `${LISTS.item}(\${route}, \${1})`,
  ),
  word(
    'len',
    'function',
    '(route)',
    'How many things the list has now.',
    `${LISTS.add}(route, 90)\nprint(len(route))`,
    'how many in …',
    LIST_BLOCKS.count,
    'len(${route})',
  ),
  word(
    LISTS.takeFirst,
    'function',
    '(route)',
    'Gives the first thing and takes it out of the list, as in a queue.',
    `${LISTS.add}(route, 90)\nprint(${LISTS.takeFirst}(route))`,
    'take out the first of …',
    LIST_BLOCKS.take,
    `${LISTS.takeFirst}(\${route})`,
  ),
  word(
    LISTS.takeLast,
    'function',
    '(route)',
    'Gives the last thing and takes it out of the list, for going back the way you came.',
    `${LISTS.add}(route, 90)\nprint(${LISTS.takeLast}(route))`,
    'take out the last of …',
    LIST_BLOCKS.take,
    `${LISTS.takeLast}(\${route})`,
  ),
  word(
    LISTS.set,
    'function',
    '(route, place, thing)',
    'Puts another thing at this place in the list. The first one is 1.',
    `${LISTS.add}(route, 90)\n${LISTS.set}(route, 1, 45)`,
    'set item … of … to …',
    LIST_BLOCKS.set,
    `${LISTS.set}(\${route}, \${1}, \${90})`,
  ),
  word(
    'set_movement_speed',
    'function',
    '(percent)',
    'Sets how fast the robot drives and turns, in % of its top speed (at least 5).',
    'set_movement_speed(50)',
    'set movement speed to …',
    'mp_move_speed',
    'set_movement_speed(${50})',
  ),
  word(
    LINE.untilLine,
    'function',
    '(colour_sensor_d, 1)',
    `Drives straight until the colour sensor is over the line, then stops: 1 forward, -1 backward. If it finds no line within ${LINE.searchMm} mm (in Config), it stops and beeps.`,
    `${LINE.untilLine}(colour_sensor_d, 1)`,
    'move … until … sees the line',
    'mp_move_until',
    `${LINE.untilLine}(\${colour_sensor_d}, \${1})`,
  ),
  word(
    LINE.untilColor,
    'function',
    '(colour_sensor_d, 1, Color.RED)',
    `Drives straight until the colour sensor sees the colour, then stops: 1 forward, -1 backward. If it finds nothing within ${LINE.searchMm} mm (in Config), it stops and beeps.`,
    `${LINE.untilColor}(colour_sensor_d, 1, Color.RED)`,
    'move … until … sees …',
    'mp_move_until',
    `${LINE.untilColor}(\${colour_sensor_d}, \${1}, Color.\${RED})`,
  ),
  word(
    LINE.setLine,
    'function',
    '(on_line, on_mat)',
    `What the colour sensor reads on the line and on the mat beside it, in %. ${LINE.untilLine} stops halfway between the two. Until it runs: ${DEFAULT_LINE.onLine} and ${DEFAULT_LINE.onMat}, a black line on a white mat.`,
    `${LINE.setLine}(${DEFAULT_LINE.onLine}, ${DEFAULT_LINE.onMat})`,
    'set the line: on the line … %, on the mat … %',
    'mp_line_set',
    `${LINE.setLine}(\${${DEFAULT_LINE.onLine}}, \${${DEFAULT_LINE.onMat}})`,
  ),
  word(
    LINE.follow,
    'function',
    '(colour_sensor_d, edge, mm)',
    'Follows one edge of the line with the colour sensor for so many millimetres, then stops: 1 the line’s left edge (the line on the sensor’s right), -1 its right edge. For straight and gently curving lines.',
    `${LINE.follow}(colour_sensor_d, 1, 300)`,
    'follow the line with … on its … edge for … mm',
    'mp_follow_line',
    `${LINE.follow}(\${colour_sensor_d}, \${1}, \${300})`,
  ),
  word(
    LINE.followUntil,
    'function',
    '(colour_sensor_d, edge, colour_sensor_c)',
    `Follows one edge of the line with the first colour sensor until the second sees a line, such as one across the way, then stops: 1 the line’s left edge, -1 its right. If the second finds no line within ${LINE.searchMm} mm (in Config), it stops and beeps.`,
    `${LINE.followUntil}(colour_sensor_d, 1, colour_sensor_c)`,
    'follow the line with … on its … edge until … sees the line',
    'mp_follow_line_until',
    `${LINE.followUntil}(\${colour_sensor_d}, \${1}, \${colour_sensor_c})`,
  ),
  word(
    LINE.between,
    'function',
    '(colour_sensor_d, colour_sensor_c, mm)',
    `Follows the line for so many millimetres with two colour sensors, one on each side of it, the left one first, then stops. The robot steers so both read alike, which keeps the line in the middle: straighter than following one edge. How hard it steers is ${LINE.betweenGain} (in Config).`,
    `${LINE.between}(colour_sensor_d, colour_sensor_c, 300)`,
    'follow the line between … and … for … mm',
    'mp_follow_between',
    `${LINE.between}(\${colour_sensor_d}, \${colour_sensor_c}, \${300})`,
  ),
  word(
    LINE.betweenUntil,
    'function',
    '(colour_sensor_d, colour_sensor_c)',
    `Follows the line with two colour sensors, one on each side of it, the left one first, until both see a line together: a crossing or a junction. Then it stops; drive through before following on. If they find no crossing within ${LINE.searchMm} mm (in Config), it stops and beeps.`,
    `${LINE.betweenUntil}(colour_sensor_d, colour_sensor_c)`,
    'follow the line between … and … until both see a crossing line',
    'mp_follow_between_until',
    `${LINE.betweenUntil}(\${colour_sensor_d}, \${colour_sensor_c})`,
  ),
  word(
    LINE.lineUp,
    'function',
    '(colour_sensor_d, colour_sensor_c, direction)',
    `Lines the robot up square to the line with two colour sensors, the left one first: each wheel moves to the line under the sensor on its own side, 1 forward or -1 backward, and back if it goes over; then the robot counts its distance and turns from here. Drive close to the line first. If they find no line within ${LINE.searchMm} mm (in Config), it stops and beeps.`,
    `${LINE.lineUp}(colour_sensor_d, colour_sensor_c, 1)`,
    'line up on the line going … with … on the left and … on the right',
    'mp_line_up',
    `${LINE.lineUp}(\${colour_sensor_d}, \${colour_sensor_c}, \${1})`,
  ),
  word(
    WALL.square,
    'function',
    '(direction, ms)',
    `Both wheels push towards the wall for ms milliseconds, -1 backward or 1 forward, so the robot lies flat against it; then it stops, and the robot counts its distance and turns from here. Drive close to the wall first. How hard the wheels push is ${WALL.push} (in Config).`,
    `${WALL.square}(-1, 1000)`,
    'square up on the wall going … for … seconds',
    'mp_square_wall',
    `${WALL.square}(\${-1}, \${1000})`,
  ),
  word(
    LIGHTS.at,
    'function',
    '(column, row, brightness)',
    'Lights one of the 5×5 lights: column 1 (left) to 5, row 1 (top) to 5, brightness 0 to 100. Each can be a variable or a sum; outside 1 to 5, nothing lights.',
    `${LIGHTS.at}(3, 1, 100)`,
    'light column … row … at …',
    'mp_light_pixel',
    `${LIGHTS.at}(\${3}, \${1}, \${100})`,
  ),
  word(
    'wait_for_motors',
    'function',
    '(motor_c, motor_d)',
    'Waits until every motor named has finished. Start them first with run_angle(…, wait=False) or run_time(…, wait=False), one line each, so they turn at the same time.',
    'motor_c.run_angle(motor_c_speed, 360, wait=False)\nmotor_d.run_angle(motor_d_speed, 360, wait=False)\nwait_for_motors(motor_c, motor_d)',
    'motor C run clockwise and D clockwise for …',
    'mp_motor_run_for',
    'wait_for_motors(${motor_c}, ${motor_d})',
  ),
  word(
    'drive_with_controller',
    'function',
    '("one stick" | "tank" | "racing")',
    'Drives the robot with the controller, once: put it in “while True:”. Menu (☰) stops the program.',
    'drive_with_controller("one stick")',
    'drive with the controller',
    'mp_ctrl_drive',
    'drive_with_controller("${one stick}")',
  ),
  word(
    'controller_pressed',
    'function',
    '(Button.A)',
    'True while a controller button is held down.',
    'print(controller_pressed(Button.A))',
    'button … is pressed',
    'mp_ctrl_pressed',
    'controller_pressed(Button.${A})',
  ),
  word(
    'controller_just_pressed',
    'function',
    '(slot, Button.A)',
    'True once each time a controller button goes down. The first number keeps each block apart; MatPilot numbers them itself.',
    'print(controller_just_pressed(0, Button.A))',
    'button … was just pressed',
    'mp_ctrl_clicked',
    'controller_just_pressed(0, Button.${A})',
  ),
  word(
    'controller_value',
    'function',
    '(index)',
    'A stick or trigger, as a number: 0 left stick ↔, 1 left stick ↕, 2 right stick ↔, 3 right stick ↕ (-100 to 100); 4 LT, 5 RT (0 to 100).',
    'print(controller_value(1))',
    'controller …',
    'mp_ctrl_value',
    'controller_value(${1})',
  ),
  word(
    'controller_rumble',
    'function',
    '(duration_ms, times)',
    'Shakes the controller: (150, 1) short, (500, 1) long, (150, 2) twice.',
    'controller_rumble(150, 1)',
    'rumble the controller …',
    'mp_ctrl_rumble',
    'controller_rumble(${150}, ${1})',
  ),
  word(
    'round',
    'function',
    '(number)',
    'The nearest whole number.',
    'print(round(2.6))',
    'round …',
    'math_round',
    'round(${x})',
  ),
  word(
    'str',
    'function',
    '(value)',
    'A value as text, to join with other text: "score: " + str(points).',
    'print(str(5))',
    'create text with …',
    'text_join',
    'str(${x})',
  ),
  namespace('random', 'Random numbers: random.randint(1, 6) is a dice.'),
  namespace('math', 'math.ceil and math.floor round up and down.'),
  namespace('Color', 'Colours, for the hub light and the colour sensor: Color.GREEN.'),
  namespace('Icon', 'Pictures for the hub’s 5×5 lights: Icon.HAPPY.'),
  namespace('Button', 'Buttons of the hub and of the controller: Button.A.'),
  namespace('Stop', 'What a motor does when it arrives: Stop.HOLD, Stop.BRAKE or Stop.COAST.'),
  word(
    'for',
    'keyword',
    'count in range(times):',
    'Repeats the lines under it a number of times.',
    'for count in range(4):\n    wait(100)',
    'repeat … times',
    'controls_repeat_ext',
    'for count in range(${4}):\n    ${pass}',
    2,
  ),
  word(
    'for each',
    'keyword',
    'item in list(route):',
    'Runs the lines under it once for each thing in the list, from the first to the last.',
    `${LISTS.add}(route, 90)\nfor item in list(route):\n    print(item)`,
    'for each … in …',
    LIST_BLOCKS.each,
    'for ${item} in list(${route}):\n    ${pass}',
  ),
  word(
    'while True',
    'keyword',
    ':',
    'Repeats the lines under it forever (until the program stops).',
    'while True:\n    wait(100)',
    'repeat forever',
    'mp_forever',
    'while True:\n    ${pass}',
    2,
  ),
  word(
    'while not',
    'keyword',
    'condition: wait(10)',
    'Waits until something is true, for example until a touch sensor is pressed.',
    'while not touch_sensor_f.pressed():\n    wait(10)',
    'wait until …',
    'mp_wait_until',
    'while not ${condition}:\n    wait(10)',
  ),
  word(
    'while',
    'keyword',
    'condition:',
    'Repeats the lines under it as long as something is true.',
    'while timer.time() < 1000:\n    wait(10)',
    'repeat while …',
    'controls_whileUntil',
    'while ${condition}:\n    ${pass}',
  ),
  word(
    'if',
    'keyword',
    'condition:',
    'Runs the lines under it only when something is true. Add elif and else for other cases.',
    'if timer.time() > 1000:\n    hub.light.on(Color.RED)',
    'if … do',
    'controls_if',
    'if ${condition}:\n    ${pass}',
    2,
  ),
  word(
    'elif',
    'keyword',
    'condition:',
    'Another case of the if above: “else if”.',
    '',
    'else if',
    'controls_if',
    'elif ${condition}:\n    ${pass}',
  ),
  word(
    'else',
    'keyword',
    ':',
    'What to do when none of the cases above is true.',
    '',
    'else',
    'controls_if',
    'else:\n    ${pass}',
  ),
  word(
    'multitask',
    'function',
    '(part_1(), part_2())',
    '“at the same time”: runs each place at once, each an async def above it; race=True is “until the first one finishes”. A program that uses it runs with run_task, so every move and wait in it is awaited. The last line’s multitask(main(), when_1(), race=True) runs the program with its “when” blocks until it ends.',
    'async def part_1():\n    await wait(100)\n\nasync def part_2():\n    await wait(200)\n\nawait multitask(part_1(), part_2())',
    'at the same time',
    'mp_at_once',
    'async def part_1():\n    ${pass}\n\nasync def part_2():\n    ${pass}\n\nawait multitask(part_1(), part_2())',
  ),
  word(
    'async',
    'keyword',
    'def when_1():',
    'A function that lets other parts of the program run while it waits: main(), the places of “at the same time”, and the “when” blocks, in a program that runs with run_task. A “when” block is an async def after main(), with while True: in it: it waits while not the question, does its blocks, then waits while the question is still true.',
    '',
    '',
    '',
  ),
  word(
    'switch_value',
    'keyword',
    ' = value',
    '“switch on”: checks one value once; the if … elif just under it picks the case the value equals, and else is “otherwise”.',
    'switch_value = colour_sensor_d.color()\nif switch_value == Color.RED:\n    wait(100)\nelif switch_value == Color.BLUE:\n    wait(200)',
    'switch on …',
    'mp_switch',
    'switch_value = ${value}\nif switch_value == ${1}:\n    ${pass}\nelif switch_value == ${2}:\n    ${pass}',
  ),
  word(
    'break',
    'keyword',
    '',
    'Leaves the loop it is in.',
    'while True:\n    break',
    'break out of loop',
    'controls_flow_statements',
  ),
  word(
    'def',
    'keyword',
    'name(inputs):',
    'Makes a block of your own (a function), in the Functions part above Main.',
    '',
    'define …',
    'mp_func_define',
    'def ${name}():\n    ${pass}',
  ),
  word(
    'raise SystemExit',
    'keyword',
    '',
    'Stops the program. Every motor stops too.',
    'raise SystemExit',
    'stop the program',
    'mp_stop_program',
  ),
  word(
    'True',
    'constant',
    '',
    'Yes: the opposite of False.',
    'print(True)',
    'true',
    'logic_boolean',
  ),
  word(
    'False',
    'constant',
    '',
    'No: the opposite of True.',
    'print(False)',
    'false',
    'logic_boolean',
  ),
  word(
    'and',
    'keyword',
    '',
    'True when both sides are true.',
    'print(True and False)',
    '… and …',
    'logic_operation',
  ),
  word(
    'or',
    'keyword',
    '',
    'True when either side is true.',
    'print(True or False)',
    '… or …',
    'logic_operation',
  ),
  word(
    'not',
    'keyword',
    '',
    'Turns true into false and false into true.',
    'print(not True)',
    'not …',
    'logic_negate',
  ),
  word('pass', 'keyword', '', 'Does nothing: a place holder where a line is needed.', '', '', ''),
];

// --- After a dot -------------------------------------------------------------------------------

const ROBOT: readonly Word[] = [
  word(
    'straight',
    'method',
    '(distance_mm)',
    'Drives straight for a distance in millimetres: positive forward, negative backward. The next line waits until it arrives.',
    'robot.straight(200)',
    'move forward for … mm',
    'mp_move',
    'straight(${200})',
    3,
  ),
  word(
    'turn',
    'method',
    '(degrees)',
    'Turns on the spot: positive turns right (clockwise seen from above), negative turns left.',
    'robot.turn(90)',
    'turn right …°',
    'mp_move_turn',
    'turn(${90})',
    3,
  ),
  word(
    'drive',
    'method',
    '(robot.settings()[0], 0)',
    'Starts driving forward and keeps going until robot.brake(). With -robot.settings()[0] it drives backward.',
    'robot.drive(robot.settings()[0], 0)',
    'start moving forward',
    'mp_move_start',
    'drive(robot.settings()[0], 0)',
  ),
  word(
    'brake',
    'method',
    '()',
    'Stops the robot.',
    'robot.brake()',
    'stop moving',
    'mp_move_stop',
    'brake()',
  ),
  word(
    'stalled',
    'method',
    '()',
    'True when the robot is told to drive but something stops it, such as a wall.',
    'print(robot.stalled())',
    'the robot is stuck',
    'mp_move_stalled',
    'stalled()',
  ),
];

const HUB: readonly Word[] = [
  namespace('light', 'The light in the hub’s centre button: hub.light.on(Color.GREEN).'),
  namespace('display', 'The hub’s 5×5 lights: pictures, text and numbers.'),
  namespace('speaker', 'The hub’s speaker: beeps and notes.'),
  namespace('imu', 'The hub’s tilt: hub.imu.tilt()[0].'),
  namespace('buttons', 'The hub’s buttons: Button.LEFT in hub.buttons.pressed().'),
];

const HUB_LIGHT: readonly Word[] = [
  word(
    'on',
    'method',
    '(Color.GREEN)',
    'Turns on the light in the centre button, in a colour.',
    'hub.light.on(Color.GREEN)',
    'set button light to …',
    'mp_light_button',
    'on(Color.${GREEN})',
  ),
  word(
    'off',
    'method',
    '()',
    'Turns off the light in the centre button.',
    'hub.light.off()',
    'turn off the button light',
    'mp_light_button_off',
    'off()',
  ),
];

const PICTURE = [
  '[',
  '        [0, 0, 0, 0, 0],',
  '        [0, 100, 0, 100, 0],',
  '        [0, 0, 0, 0, 0],',
  '        [100, 0, 0, 0, 100],',
  '        [0, 100, 100, 100, 0],',
  '    ]',
].join('\n');

const HUB_DISPLAY: readonly Word[] = [
  word(
    'icon',
    'method',
    '(Icon.HAPPY)',
    'Shows a ready-made picture on the 5×5 lights.',
    'hub.display.icon(Icon.HAPPY)',
    'hub display …',
    'mp_hub_display_icon',
    'icon(Icon.${HAPPY})',
  ),
  word(
    'icon (picture)',
    'method',
    '([5 rows of 5 numbers])',
    'Shows your own picture: 5 rows of 5 lights, each 0 (off) to 100 (bright), in steps of 10. The first row is the top.',
    `hub.display.icon(${PICTURE})`,
    'show picture',
    'mp_light_show',
    `icon(${PICTURE})`,
  ),
  word(
    'text',
    'method',
    "('text')",
    'Scrolls text across the 5×5 lights.',
    "hub.display.text('Hi')",
    'write …',
    'mp_light_write',
    "text('${Hi}')",
  ),
  word(
    'number',
    'method',
    '(number)',
    'Shows a number on the 5×5 lights.',
    'hub.display.number(42)',
    'hub display number …',
    'mp_hub_display_number',
    'number(${42})',
  ),
  word(
    'pixel',
    'method',
    '(row, column, brightness)',
    'Turns on one light: row 0 (top) to 4, column 0 (left) to 4, brightness 0 to 100. With a variable, use light_at(…).',
    'hub.display.pixel(0, 0, 100)',
    'light column … row … at …',
    'mp_light_pixel',
    'pixel(${0}, ${0}, ${100})',
  ),
  word(
    'off',
    'method',
    '()',
    'Turns off the 5×5 lights.',
    'hub.display.off()',
    'turn off the lights',
    'mp_light_off',
    'off()',
  ),
];

const HUB_SPEAKER: readonly Word[] = [
  word(
    'beep',
    'method',
    '()',
    'A short beep.',
    'hub.speaker.beep()',
    'beep',
    'mp_sound_beep',
    'beep()',
  ),
  word(
    'beep (note)',
    'method',
    '(frequency_hz, milliseconds)',
    'Plays a sound: 262 is C (do), 440 is A (la). 1000 milliseconds are 1 second.',
    'hub.speaker.beep(440, 500)',
    'play note … for … seconds',
    'mp_sound_note',
    'beep(${440}, ${500})',
  ),
  word(
    'volume',
    'method',
    '(percent)',
    'Sets how loud the speaker is, 0 to 100.',
    'hub.speaker.volume(50)',
    'set volume to …',
    'mp_sound_volume',
    'volume(${50})',
  ),
];

const HUB_IMU: readonly Word[] = [
  word(
    'tilt',
    'method',
    '()[0 or 1]',
    'How far the hub tips, in degrees: [0] forward and back (pitch), [1] to the side (roll).',
    'print(hub.imu.tilt()[0])',
    'hub tilt pitch (°)',
    'mp_hub_tilt',
    'tilt()[${0}]',
  ),
];

const HUB_BUTTONS: readonly Word[] = [
  word(
    'pressed',
    'method',
    '()',
    'The hub buttons held down now. Ask with “in”: Button.LEFT in hub.buttons.pressed().',
    'print(Button.LEFT in hub.buttons.pressed())',
    'hub … button is pressed',
    'mp_hub_button',
    'pressed()',
  ),
];

const TIMER: readonly Word[] = [
  word(
    'time',
    'method',
    '()',
    'Milliseconds since the program started, or since timer.reset().',
    'print(timer.time())',
    'timer (ms)',
    'mp_timer',
    'time()',
  ),
  word(
    'reset',
    'method',
    '()',
    'Starts the timer again from 0.',
    'timer.reset()',
    'reset timer',
    'mp_timer_reset',
    'reset()',
  ),
];

const RADIO_WORDS: readonly Word[] = [
  word(
    'broadcast',
    'method',
    '(message)',
    'Sends a word or a number to the other robot, which hears it with observe. The robot keeps sending it until it sends another.',
    "radio.broadcast('go')",
    'send message …',
    'mp_message_send',
    "broadcast(${'go'})",
  ),
  word(
    'observe',
    'method',
    '(RADIO_HEAR_CHANNEL)',
    'What the other robot is sending now, or None when nothing has come for a second. while not radio.observe(RADIO_HEAR_CHANNEL) == "go": wait(10) is “wait until message go”.',
    'print(radio.observe(RADIO_HEAR_CHANNEL))',
    'last message',
    'mp_message_last',
    'observe(RADIO_HEAR_CHANNEL)',
  ),
];

const RANDOM: readonly Word[] = [
  word(
    'randint',
    'function',
    '(lowest, highest)',
    'A random whole number from lowest to highest, both included: random.randint(1, 6) is a dice.',
    'print(random.randint(1, 6))',
    'random integer from … to …',
    'math_random_int',
    'randint(${1}, ${6})',
  ),
];

const MATH: readonly Word[] = [
  word(
    'ceil',
    'function',
    '(number)',
    'Rounds up: 2.1 becomes 3.',
    'print(math.ceil(2.1))',
    'round up …',
    'math_round',
    'ceil(${x})',
  ),
  word(
    'floor',
    'function',
    '(number)',
    'Rounds down: 2.9 becomes 2.',
    'print(math.floor(2.9))',
    'round down …',
    'math_round',
    'floor(${x})',
  ),
];

/** The simple blocks' motor on a port (`motor_a`). */
function simpleMotor(name: string): Word[] {
  const speed = `${name}_speed`;
  return [
    word(
      'run_angle',
      'method',
      `(${speed}, degrees)`,
      'Turns the motor by an angle, in degrees: 360 is one turn; negative turns the other way.',
      `${name}.run_angle(${speed}, 90)`,
      `motor ${name.slice(-1).toUpperCase()} run clockwise for … °`,
      'mp_motor_run_for',
      `run_angle(${speed}, \${90})`,
      2,
    ),
    word(
      'run_time',
      'method',
      `(${speed}, milliseconds)`,
      'Turns the motor for a time: 1000 milliseconds are 1 second. -speed turns the other way.',
      `${name}.run_time(${speed}, 1000)`,
      `motor ${name.slice(-1).toUpperCase()} run clockwise for … seconds`,
      'mp_motor_run_for',
      `run_time(${speed}, \${1000})`,
    ),
    word(
      'run',
      'method',
      `(${speed})`,
      'Starts the motor; it keeps turning until brake(). -speed turns the other way.',
      `${name}.run(${speed})`,
      `motor ${name.slice(-1).toUpperCase()} start clockwise`,
      'mp_motor_start',
      `run(${speed})`,
    ),
    word(
      'brake',
      'method',
      '()',
      'Stops the motor.',
      `${name}.brake()`,
      `motor ${name.slice(-1).toUpperCase()} stop`,
      'mp_motor_stop_simple',
      'brake()',
    ),
    word(
      'reset_angle',
      'method',
      '(0)',
      'Counts the motor’s position from 0 again.',
      `${name}.reset_angle(0)`,
      `set motor ${name.slice(-1).toUpperCase()} position to 0`,
      'mp_motor_reset_position',
      'reset_angle(0)',
    ),
    word(
      'run_target',
      'method',
      `(${speed}, degrees)`,
      'Turns the motor to a position, in degrees from where it was set to 0, whichever way it has to turn.',
      `${name}.run_target(${speed}, 0)`,
      `motor ${name.slice(-1).toUpperCase()} go to position … °`,
      'mp_motor_run_to',
      `run_target(${speed}, \${0})`,
      2,
    ),
    word(
      'angle',
      'method',
      '()',
      'Where the motor is, in degrees (360 per turn).',
      `print(${name}.angle())`,
      `motor ${name.slice(-1).toUpperCase()} position (°)`,
      'mp_motor_position',
      'angle()',
    ),
    word(
      'run_until_stalled',
      'method',
      `(${speed}, then=Stop.HOLD, duty_limit=${STALL_STRENGTH_DEFAULT})`,
      'Turns the motor until something stops it, then holds it there. The program waits until then. duty_limit is how hard it may push, from 1 to 100 %. -speed turns the other way.',
      `${name}.run_until_stalled(${speed}, then=Stop.HOLD, duty_limit=${STALL_STRENGTH_DEFAULT})`,
      `motor ${name.slice(-1).toUpperCase()} run clockwise until it stalls, strength ${STALL_STRENGTH_DEFAULT} %`,
      'mp_motor_run_until_stalled',
      `run_until_stalled(${speed}, then=Stop.HOLD, duty_limit=\${${STALL_STRENGTH_DEFAULT}})`,
    ),
    word(
      'stalled',
      'method',
      '()',
      'True when the motor is told to turn but something stops it.',
      `print(${name}.stalled())`,
      `motor ${name.slice(-1).toUpperCase()} is stalled`,
      'mp_motor_stalled',
      'stalled()',
    ),
  ];
}

function simpleSensor(kind: string, name: string): Word[] {
  const port = name.slice(-1).toUpperCase();
  switch (kind) {
    case 'colour_sensor':
      return [
        word(
          'color',
          'method',
          '()',
          'The colour the sensor sees: Color.RED, YELLOW, GREEN, BLUE, WHITE or NONE. Check it with “switch on”, or compare it.',
          `print(${name}.color())`,
          `colour sensor ${port} colour`,
          'mp_sensor_color',
          'color()',
        ),
        word(
          'color',
          'method',
          '() == Color.RED',
          'The colour the sensor sees. Compare it: colour_sensor_d.color() == Color.RED.',
          `print(${name}.color() == Color.RED)`,
          `colour sensor ${port} sees …`,
          'mp_sensor_color_is',
          'color() == Color.${RED}',
        ),
        word(
          'reflection',
          'method',
          '()',
          'How much light comes back from the surface, in %.',
          `print(${name}.reflection())`,
          `colour sensor ${port} reflection (%)`,
          'mp_sensor_reflection',
          'reflection()',
        ),
      ];
    case 'distance_sensor':
      return [
        word(
          'distance',
          'method',
          '()',
          'How far away something is, in millimetres (2000 when nothing is in range). Compare it: distance() < 100.',
          `print(${name}.distance())`,
          `distance sensor ${port} distance (mm)`,
          'mp_sensor_distance',
          'distance()',
        ),
      ];
    default:
      return [
        word(
          'pressed',
          'method',
          '()',
          'True while the touch sensor is pressed.',
          `print(${name}.pressed())`,
          `touch sensor ${port} is pressed`,
          'mp_sensor_pressed',
          'pressed()',
        ),
        word(
          'force',
          'method',
          '()',
          'How hard the touch sensor is pressed, in newtons (N).',
          `print(${name}.force())`,
          `touch sensor ${port} force (N)`,
          'mp_sensor_force',
          'force()',
        ),
      ];
  }
}

/** A device set up in the "set up" block, by its type. */
function setUpDevice(name: string, type: DeviceType): Word[] {
  const value = (
    label: string,
    info: string,
    block: string,
    blockType: string,
    insert = `${label}()`,
  ) => word(label, 'method', '()', info, `print(${name}.${insert})`, block, blockType, insert);
  switch (type) {
    case 'Motor': {
      const move = (
        label: string,
        detail: string,
        info: string,
        args: string,
        block: string,
        blockType: string,
      ) =>
        word(
          label,
          'method',
          detail,
          info,
          `${name}.${label}(${args})`,
          block,
          blockType,
          `${label}(${args.replace(/(\d+)/g, '${$1}')})`,
        );
      return [
        move(
          'run',
          '(speed)',
          'Turns at a speed in °/s until it is stopped.',
          '500',
          'motor run at … °/s',
          'mp_motor_run',
        ),
        move(
          'run_angle',
          '(speed, degrees)',
          'Turns by an angle at a speed (°/s); then it holds. then=Stop.BRAKE or wait=False change that.',
          '500, 360',
          'motor run at … °/s for … °',
          'mp_motor_run_angle',
        ),
        move(
          'run_target',
          '(speed, angle)',
          'Turns to an angle (°) at a speed (°/s).',
          '500, 0',
          'motor run at … °/s to angle … °',
          'mp_motor_run_target',
        ),
        move(
          'run_time',
          '(speed, milliseconds)',
          'Turns for a time at a speed (°/s).',
          '500, 1000',
          'motor run at … °/s for … ms',
          'mp_motor_run_time',
        ),
        move(
          'dc',
          '(power)',
          'Runs at a power, in %, without speed control.',
          '50',
          'motor power … %',
          'mp_motor_dc',
        ),
        move(
          'reset_angle',
          '(degrees)',
          'Sets what angle the motor counts from.',
          '0',
          'set motor angle to … °',
          'mp_motor_reset_angle',
        ),
        word(
          'stop',
          'method',
          '()',
          'Stops the motor and lets it spin freely.',
          `${name}.stop()`,
          'motor stop (coast)',
          'mp_motor_stop',
          'stop()',
        ),
        word(
          'brake',
          'method',
          '()',
          'Stops the motor, braking.',
          `${name}.brake()`,
          'motor stop (brake)',
          'mp_motor_stop',
          'brake()',
        ),
        word(
          'hold',
          'method',
          '()',
          'Stops the motor and holds it where it is.',
          `${name}.hold()`,
          'motor stop (hold)',
          'mp_motor_stop',
          'hold()',
        ),
        value('angle', 'The motor’s angle, in degrees.', 'motor angle (°)', 'mp_motor_angle'),
        value('speed', 'The motor’s speed, in °/s.', 'motor speed (°/s)', 'mp_motor_speed'),
      ];
    }
    case 'ColorSensor':
      return [
        value(
          'color',
          'The colour the sensor sees; compare it with == Color.RED.',
          'colour sensor sees …',
          'mp_color_sees',
          'color() == Color.RED',
        ),
        value(
          'reflection',
          'How much light comes back from the surface, in %.',
          'colour sensor reflection (%)',
          'mp_color_reflection',
        ),
        value(
          'ambient',
          'How much light there is around, in %.',
          'colour sensor ambient light (%)',
          'mp_color_ambient',
        ),
      ];
    case 'UltrasonicSensor':
      return [
        value(
          'distance',
          'How far away something is, in millimetres (2000 when nothing is in range).',
          'distance sensor distance (mm)',
          'mp_ultrasonic_distance',
        ),
      ];
    case 'ForceSensor':
      return [
        value(
          'force',
          'How hard it is pressed, in newtons (N).',
          'touch sensor force (N)',
          'mp_force_force',
        ),
        value(
          'pressed',
          'True while it is pressed.',
          'touch sensor is pressed',
          'mp_force_pressed',
        ),
        value(
          'touched',
          'True when it is touched, even lightly.',
          'touch sensor is touched',
          'mp_force_touched',
        ),
      ];
  }
}

const constant = (label: string, info: string): Word =>
  word(label, 'constant', '', info, '', '', '');

function colors(): Word[] {
  const names = new Map<string, string[]>();
  for (const [label, value] of LIGHT_COLOR_OPTIONS)
    names.set(value, [`${label}: for the hub light`]);
  for (const [label, value] of SENSOR_COLOR_OPTIONS) {
    names.set(value, [...(names.get(value) ?? [label]), 'the colour sensor knows it']);
  }
  return [...names].map(([value, about]) => constant(value, about.join('; ') + '.'));
}

const ICONS = ICON_OPTIONS.map(([label, value]) => constant(value, `A picture: ${label}.`));
const BUTTONS = [
  ...BUTTON_OPTIONS.map(([label, value]) => constant(value, `The hub’s ${label} button.`)),
  ...XBOX_BUTTONS.map((button) =>
    constant(button.python, `The controller’s ${button.label} button.`),
  ),
].filter((each, index, all) => all.findIndex((other) => other.label === each.label) === index);
const STOPS = THEN_OPTIONS.map(([label, value]) => constant(value, `After moving: ${label}.`));

const SIMPLE_DEVICE = /^(motor|colour_sensor|distance_sensor|touch_sensor)_([a-f])$/;

/** The simple blocks' device and speed names, on every port. */
function portNames(): Word[] {
  const out: Word[] = [];
  for (const port of PORTS) {
    const p = port.toLowerCase();
    out.push(
      namespace(
        `motor_${p}`,
        `The motor on port ${port}, for the simple motor blocks. Type motor_${p}. to move it.`,
      ),
      word(
        `motor_${p}_speed`,
        'variable',
        '',
        `The speed the simple blocks use for motor ${port}. Set it in % of the top speed: motor_${p}_speed = motor_${p}.control.limits()[0] * 50 // 100.`,
        `motor_${p}_speed = motor_${p}.control.limits()[0] * 50 // 100`,
        `set motor ${port} speed to …`,
        'mp_motor_set_speed',
        `motor_${p}_speed = motor_${p}.control.limits()[0] * \${50} // 100`,
      ),
      namespace(`colour_sensor_${p}`, `The colour sensor on port ${port}.`),
      namespace(`distance_sensor_${p}`, `The distance sensor on port ${port}.`),
      namespace(`touch_sensor_${p}`, `The touch sensor on port ${port}.`),
    );
  }
  return out;
}

const DEVICE_LABEL: Record<DeviceType, string> = {
  Motor: 'motor',
  ColorSensor: 'colour sensor',
  UltrasonicSensor: 'distance sensor',
  ForceSensor: 'touch sensor',
};

/** What may follow a list's name. */
function listWords(name: string): Word[] {
  return [
    word(
      'clear',
      'method',
      '()',
      'Takes everything out of the list, so it is empty.',
      `${name}.clear()`,
      `clear ${name}`,
      LIST_BLOCKS.clear,
      'clear()',
    ),
  ];
}

/** The child's own name for a Python name, to stand beside it where the two read differently. */
function beside(name: string, names: ProgramNames): string {
  const own = shownName(name, names.own);
  return own === name ? '' : `“${own}”`;
}

/** What stands beside a function: its inputs, by the child's names, and its own name when it has another. */
function functionDetail(fn: ProgramNames['functions'][number]): string {
  const inputs = `(${fn.inputs.map((input) => input.own).join(', ')})`;
  return fn.own === fn.name ? inputs : `${inputs} “${fn.own}”`;
}

/** This program's own names, for the top level. */
function programWords(names: ProgramNames): Word[] {
  const own = (name: string) => shownName(name, names.own);
  return [
    ...names.variables.map((name) =>
      word(
        name,
        'variable',
        beside(name, names),
        'A variable of this tab.',
        `${name} = 0`,
        `set ${own(name)} to …`,
        'variables_set',
        name,
        1,
      ),
    ),
    ...names.lists.map((name) =>
      word(
        name,
        'variable',
        beside(name, names),
        `A list of this tab: many things, kept in order. ${LISTS.add}(${name}, 90) adds to it, ${LISTS.item}(${name}, 1) is its first thing.`,
        `${LISTS.add}(${name}, 90)`,
        `add … to ${own(name)}`,
        LIST_BLOCKS.add,
        name,
        1,
      ),
    ),
    ...names.shared.map((name) =>
      word(
        name,
        'variable',
        beside(name, names),
        'A shared variable: every tab sees the same value.',
        `${name} = 0`,
        `set shared ${own(name)} to …`,
        'mp_shared_set',
        name,
        1,
      ),
    ),
    ...names.devices.map((device) =>
      namespace(
        device.name,
        `The ${DEVICE_LABEL[device.type]} set up as “${own(device.name)}” in the “set up” block. Type ${device.name}. to use it.`,
        1,
      ),
    ),
    ...names.functions
      .filter((fn) => fn.tab === null)
      .map((fn) =>
        word(
          fn.name,
          'function',
          functionDetail(fn),
          'A function of this tab: your own block.',
          '',
          fn.own,
          'mp_func_call',
          `${fn.name}(${fn.inputs.map((input) => `\${${input.name}}`).join(', ')})`,
          1,
        ),
      ),
    ...names.tabs.map((tab) =>
      namespace(tab, `The tab “${tab}”: type ${tab}. to use its functions.`, 1),
    ),
  ];
}

/** The words that may follow `path.` (`''`: words on their own). */
export function wordsAfter(path: string, names: ProgramNames = NO_NAMES): readonly Word[] {
  switch (path) {
    case '':
      return [...programWords(names), ...TOP, ...portNames()];
    case 'robot':
      return ROBOT;
    case 'hub':
      return HUB;
    case 'hub.light':
      return HUB_LIGHT;
    case 'hub.display':
      return HUB_DISPLAY;
    case 'hub.speaker':
      return HUB_SPEAKER;
    case 'hub.imu':
      return HUB_IMU;
    case 'hub.buttons':
      return HUB_BUTTONS;
    case 'timer':
      return TIMER;
    case 'radio':
      return RADIO_WORDS;
    case 'random':
      return RANDOM;
    case 'math':
      return MATH;
    case 'Color':
      return colors();
    case 'Icon':
      return ICONS;
    case 'Button':
      return BUTTONS;
    case 'Stop':
      return STOPS;
    case 'setup':
      return [
        ...names.shared.map((name) =>
          word(
            name,
            'variable',
            beside(name, names),
            'A shared variable: every tab sees the same value.',
            '',
            '',
            '',
            name,
          ),
        ),
        ...PORTS.map((port) =>
          word(
            `motor_${port.toLowerCase()}_speed`,
            'variable',
            '',
            `The speed the simple blocks use for motor ${port}.`,
            '',
            '',
            '',
          ),
        ),
      ];
    default:
      break;
  }
  const simple = SIMPLE_DEVICE.exec(path);
  if (simple) return simple[1] === 'motor' ? simpleMotor(path) : simpleSensor(simple[1]!, path);
  if (names.lists.includes(path)) return listWords(path);
  const device = names.devices.find((each) => each.name === path);
  if (device) return setUpDevice(device.name, device.type);
  if (names.tabs.includes(path)) {
    return names.functions
      .filter((fn) => fn.tab === path)
      .map((fn) =>
        word(
          fn.name,
          'function',
          functionDetail(fn),
          `A function in the tab “${path}”.`,
          '',
          fn.own,
          'mp_func_call',
          `${fn.name}(${fn.inputs.map((input) => `\${${input.name}}`).join(', ')})`,
        ),
      );
  }
  return [];
}

/** The word a dotted name means (`['robot', 'straight']`), for the help that shows on hover. */
export function wordFor(path: readonly string[], names: ProgramNames = NO_NAMES): Word | null {
  if (path.length === 0) return null;
  const last = path[path.length - 1]!;
  const before = path.slice(0, -1).join('.');
  const found = wordsAfter(before, names).filter(
    (each) =>
      each.label === last ||
      each.label.startsWith(`${last} `) ||
      each.insert.startsWith(`${last}(`),
  );
  return found[0] ?? null;
}
