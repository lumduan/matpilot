/**
 * Every block, explained for the Docs' "Every block" page (asked for on 2026-11-08: "the Docs
 * should explain every block, what it is for and when to use it, in case some overlap"). The
 * page and the Docs search read this list; ./reference.test.ts keeps it true:
 * - every block the toolbox offers has an entry, and every entry's type is a real block;
 * - each entry's words are the block's own words, in order;
 * - each entry's Python is what the generator really makes for that block;
 * - each entry's shape is the block's shape.
 *
 * The Pybricks behaviour stated here is cited in ./pybricks.ts.
 */
import { CATEGORY_COLOURS } from './colours';
import { STALL_STRENGTH_DEFAULT } from './pybricks';
import {
  DEFAULT_LINE,
  FOLLOW_SPEED_DEFAULT_MM_S,
  LINE_NAMES,
  LINE_SEARCH_DEFAULT_MM,
} from '../robots/line-program';
import { WALL_NAMES, WALL_PUSH_DEFAULT } from '../robots/wall-program';

/** How a block looks, as the Docs draw it. */
export type BlockShape =
  /** Starts a stack: nothing goes above it. */
  | 'hat'
  /** One step of a program. */
  | 'step'
  /** Holds other blocks inside it (a loop, an "if"). */
  | 'wrap'
  /** A value: a number, a text, a colour. */
  | 'value'
  /** A question: true or false. */
  | 'question';

export interface BlockReference {
  /** The block's type. */
  readonly type: string;
  /** The block's words in order, as it shows them; "…" is a place for another block. */
  readonly words: string;
  readonly shape: BlockShape;
  /** What it does. */
  readonly what: string;
  /** When to use it. */
  readonly when: string;
  /** The Python it makes; "…" stands for what other blocks put there. A value block: its value. */
  readonly python: string;
  /** A block that is easy to mix up with this one, and the difference. */
  readonly alike?: string;
  /** The other categories that offer the same block. */
  readonly alsoIn?: readonly string[];
  /** The block's own colour, when it differs from its category's. */
  readonly colour?: string;
}

export interface ReferenceCategory {
  /** The category's name in the toolbox; Advanced's own categories are "Advanced › Output". */
  readonly name: string;
  /** For links: `#cat-<id>`. */
  readonly id: string;
  readonly colour: string;
  /** What the category is for. */
  readonly about: string;
  readonly blocks: readonly BlockReference[];
}

const C = CATEGORY_COLOURS;

/** Blocks that are easy to mix up, for the top of the page: [question, answer, block types]. */
export const ALIKE: readonly {
  readonly question: string;
  readonly answer: string;
  readonly types: readonly string[];
}[] = [
  {
    question: 'print or write?',
    answer:
      '“print” sends text or a number to the computer: it appears in the Monitor on the page, never on the hub. “write” shows text on the hub’s 5×5 lights, one letter at a time, with no computer needed. Use print to check what your program is doing; use write to show something on the robot.',
    types: ['mp_print', 'mp_light_write'],
  },
  {
    question: 'print or plot?',
    answer:
      'Both go to the computer. “print” adds a line of text to the Monitor; “plot” draws the value as a line in the Plotter, so you can see it change over time.',
    types: ['mp_print', 'mp_plot'],
  },
  {
    question: '“wait 1 seconds” or “wait 1000 ms”?',
    answer:
      'The same: 1000 milliseconds are 1 second. Control has the one in seconds; Advanced › Flow has the one in milliseconds.',
    types: ['mp_wait_seconds', 'mp_wait'],
  },
  {
    question: '“move forward for” or “start moving”?',
    answer:
      '“move forward for” drives a set distance, and the next block waits until the robot gets there. “start moving” sets off and goes straight on to the next block; the robot keeps going until “stop moving”.',
    types: ['mp_move', 'mp_move_start'],
  },
  {
    question: '“stop moving”, “stop the program” or “break out of loop”?',
    answer:
      '“stop moving” stops the wheels and the program goes on. “break out of loop” leaves the loop it is in and goes on after it. “stop the program” ends everything, and every motor stops.',
    types: ['mp_move_stop', 'mp_stop_program', 'controls_flow_statements'],
  },
  {
    question: 'Follow the line with one colour sensor, or between two?',
    answer:
      '“follow the line with D on its left edge” keeps one sensor on one edge of the line. “follow the line between D and C” needs two colour sensors, one on each side of the line, about one and a half times its width apart; it keeps the line in the middle and drives straighter. Each has an “until” block that stops at a line across the way.',
    types: ['mp_follow_line', 'mp_follow_between'],
  },
  {
    question: '“at the same time”: “wait for all” or “until the first one finishes”?',
    answer:
      '“wait for all” waits until every place is done, so the whole takes as long as its longest place: drive and open the claw, then go on. “until the first one finishes” goes on as soon as one place is done and stops the others: a light that blinks for ever while the robot drives stops when the drive ends, and “wait 2 seconds” in one place is a time limit for the other.',
    types: ['mp_at_once'],
  },
  {
    question: '“wait until message” or “last message”?',
    answer:
      '“wait until message go” stops the program until the other robot sends “go”. “last message” gives what the other robot is sending now, at once, without waiting: use it with “if” or to read a number it sends. A message stays on until the robot sends another one.',
    types: ['mp_message_wait', 'mp_message_last'],
  },
  {
    question: '“repeat forever”, “repeat while” or “wait until”?',
    answer:
      '“repeat forever” never ends (use it for a robot that keeps checking its sensors). “repeat while” repeats the blocks inside as long as the question is true. “wait until” does nothing until the question becomes true, then goes on.',
    types: ['mp_forever', 'controls_whileUntil', 'mp_wait_until'],
  },
  {
    question: '“wait until” or “when”?',
    answer:
      '“wait until red” waits once, and the program waits with it: the next block runs when the sensor sees red. A “when red” block keeps asking while the program does other things, and runs its blocks each time the sensor comes to red, until the program ends.',
    types: ['mp_wait_until', 'mp_when'],
  },
  {
    question: '“if … else if” or “switch on”?',
    answer:
      'Both pick one of several cases. “switch on” reads one thing once, such as the colour the sensor sees, and does the case that matches; it is shorter when all the questions ask the same sensor. Use “if … else if” when each case asks something different.',
    types: ['controls_if', 'mp_switch'],
  },
  {
    question: '“is pressed” or “is touched” (touch sensor)?',
    answer:
      '“is pressed” is true when the button is pushed in with some force (3 newtons or more); “is touched” is true at the lightest touch. “force” gives the push in newtons.',
    types: ['mp_sensor_pressed', 'mp_force_touched', 'mp_sensor_force'],
  },
  {
    question: '“button is pressed” or “button was just pressed” (controller)?',
    answer:
      '“is pressed” is true all the time the button is held down: use it for something that runs while you hold it. “was just pressed” is true once each time the button goes down: use it to count presses or to switch something on and off.',
    types: ['mp_ctrl_pressed', 'mp_ctrl_clicked'],
  },
  {
    question: 'Two “motor run for” blocks, or one with ⊕?',
    answer:
      '“motor C run for 1 rotations” waits until motor C is done, so a second block for motor D starts only then: the motors turn one after the other. Press ⊕ on the first block instead and choose D: “motor C run ↻ and D ↺ for 1 rotations” starts them together and waits for both. “motor start” and “motor stop” have ⊕ too.',
    types: ['mp_motor_run_for', 'mp_motor_start'],
  },
  {
    question: 'The simple blocks or the Advanced ones?',
    answer:
      'They make the same Python calls. The simple blocks (Movement, Motors, Light, Sound, Sensors) name a motor or sensor by its port and use friendly units. The Advanced blocks name devices you set up yourself, and offer every choice Pybricks has, such as speeds in degrees per second and how a motor stops. Start with the simple ones; both can be used in one program.',
    types: ['mp_motor_run_for', 'mp_motor_run_angle'],
  },
];

export const REFERENCE: readonly ReferenceCategory[] = [
  {
    name: 'Start',
    id: 'start',
    colour: C.flow,
    about:
      'Every program has one start block. It is already on the page when you open Blocks. A “when” block starts a stack of its own, which runs beside the program.',
    blocks: [
      {
        type: 'mp_program',
        words: 'when the program starts',
        shape: 'hat',
        what: 'The program runs the blocks under it from top to bottom. When they are done, or you press Stop, every motor stops. Blocks that are not attached under it do not run: they look faded (striped in the dark theme), and the page lists them under “Not running”.',
        when: 'Always: put your blocks under it, in order, until they snap in. Only the main tab has one.',
        python: 'try:\n    …\nfinally:\n    …stop()',
      },
      {
        type: 'mp_when',
        words: 'when …',
        shape: 'hat',
        what: 'Each time its question becomes true, the blocks under it run, while the program goes on. Then it waits until the question is false again, so a robot that crosses one red line runs them once. It stops when the program ends.',
        when: 'For something that can happen at any moment: a red line, a wall coming close, a button pressed. Keep the program going (with “repeat forever”, or blocks that take a while), or it ends before anything happens. Only the main tab has them.',
        python:
          'async def when_1():\n    while True:\n        while not …:\n            await wait(10)\n        …\n        while …:\n            await wait(10)\n…run_task(multitask(main(), when_1(), race=True))',
        alike:
          '“wait until” waits once, and the program waits with it; “when” keeps asking beside the program and runs its blocks each time. A program that uses it runs with run_task, so its Python awaits each move.',
        alsoIn: ['Control', 'Conditions', 'Controller', 'Advanced › Flow'],
      },
    ],
  },
  {
    name: 'Movement',
    id: 'movement',
    colour: C.movement,
    about:
      'The robot drives on two wheel motors. Choose your robot above the blocks (Robot), and these blocks use its wheels and ports.',
    blocks: [
      {
        type: 'mp_move',
        words: 'move forward for 1 rotations',
        shape: 'step',
        what: 'Drives the robot straight, forward or backward, then stops. The next block waits until the robot has arrived. Tap the unit for rotations of the wheels, millimetres or seconds.',
        when: 'To drive a set distance: the usual way to move.',
        python: 'robot.straight(1 * math.pi * WHEEL_DIAMETER_MM)',
        alike: '“start moving” sets off and goes on to the next block at once.',
      },
      {
        type: 'mp_move_turn',
        words: 'turn right 90°',
        shape: 'step',
        what: 'Turns the robot on the spot by the angle on the dial, then the next block runs.',
        when: 'To face a new direction. Drag the robot on the dial to where it should face.',
        python: 'robot.turn(90)',
      },
      {
        type: 'mp_move_until',
        words: 'move forward until D sees the line',
        shape: 'step',
        what: `Drives straight, forward or backward, until the colour sensor on that port is over the line, then stops. Tap “the line” to stop at red, yellow, green, blue or white instead. The next block waits until the robot has stopped. If the sensor finds nothing within ${LINE_SEARCH_DEFAULT_MM} mm (${LINE_NAMES.searchMm} in Config), the robot stops, beeps and says so in the Monitor.`,
        when: 'To find your place on the mat. Driving and turning add up small errors; a line is always in the same place, so the robot knows where it is again when it stops on one.',
        python: 'drive_until_line(colour_sensor_d, 1)',
        alike:
          '“start moving”, then “wait until …”, then “stop moving” does the same in three blocks, but never gives up when there is no line.',
      },
      {
        type: 'mp_line_set',
        words: 'set the line: on the line 10 %, on the mat 90 %',
        shape: 'step',
        what: `Tells the robot what its colour sensor reads on the line and on the mat beside it, in %. “move … until … sees the line” stops when the reading passes halfway between the two. Without this block: ${DEFAULT_LINE.onLine} % and ${DEFAULT_LINE.onMat} %, a black line on a white mat.`,
        when: 'At the start of the program, when your line or mat is not black on white. Measure both numbers with “colour sensor … reflection” on the real mat.',
        python: 'set_line(10, 90)',
      },
      {
        type: 'mp_follow_line',
        words: 'follow the line with D on its left edge for 300 mm',
        shape: 'step',
        what: `Follows one edge of the line with the colour sensor on that port for so many millimetres, then stops. On the left edge the line is on the sensor’s right, seen the way the robot drives; on the right edge, on its left. The robot steers back towards the edge, harder the further off it the sensor reads, at ${FOLLOW_SPEED_DEFAULT_MM_S} mm/s (${LINE_NAMES.followSpeed} in Config). The next block waits until the robot has stopped.`,
        when: 'To drive along a line and arrive straight and in the same place every time. It is for straight and gently curving lines: at a sharp corner, stop with “… until … sees the line” and turn.',
        python: 'follow_line(colour_sensor_d, 1, 300)',
        alike:
          '“move … until … sees the line” drives straight to a line; this one drives along it.',
      },
      {
        type: 'mp_follow_line_until',
        words: 'follow the line with D on its left edge until C sees the line',
        shape: 'step',
        what: `Follows one edge of the line with the first colour sensor until the second one sees a line, such as a line across the way, then stops. It needs two colour sensors on different ports. If the second finds no line within ${LINE_SEARCH_DEFAULT_MM} mm (${LINE_NAMES.searchMm} in Config), the robot stops, beeps and says so in the Monitor.`,
        when: 'To follow a line up to a crossing line or a corner, and stop there. At a sharp corner, turn after this block, then follow the next line.',
        python: 'follow_line_until(colour_sensor_d, 1, colour_sensor_c)',
      },
      {
        type: 'mp_follow_between',
        words: 'follow the line between D and C for 300 mm',
        shape: 'step',
        what: `Follows the line for so many millimetres with two colour sensors, one on each side of it, then stops. The robot steers so that both sensors read the same, which keeps the line in the middle, between them, at ${FOLLOW_SPEED_DEFAULT_MM_S} mm/s (${LINE_NAMES.followSpeed} in Config; how hard it steers is ${LINE_NAMES.betweenGain}). The sensors work best about one and a half times the line’s width apart, measured centre to centre: 30 to 35 mm for a 20 mm line. The left port is the sensor on the robot’s left. The next block waits until the robot has stopped.`,
        when: 'To drive along a line straighter than with one sensor, when the robot has two colour sensors. Start with the line between the sensors.',
        python: 'follow_between(colour_sensor_d, colour_sensor_c, 300)',
        alike:
          '“follow the line with … on its … edge” follows one edge of the line with one sensor; this block keeps the line between two sensors and drives straighter.',
      },
      {
        type: 'mp_follow_between_until',
        words: 'follow the line between D and C until both see a crossing line',
        shape: 'step',
        what: `Follows the line with two colour sensors, one on each side of it, keeping the line in the middle, until both see a line together, such as a line across the way or a junction, then stops. If they find no crossing within ${LINE_SEARCH_DEFAULT_MM} mm (${LINE_NAMES.searchMm} in Config), the robot stops, beeps and says so in the Monitor.`,
        when: 'To follow a line up to a crossing line or a junction, and stop there. Then drive through it with “move … mm” before you follow on: following on into a junction where the lines split ahead takes one of the branches.',
        python: 'follow_between_until(colour_sensor_d, colour_sensor_c)',
        alike:
          '“follow the line with … on its … edge until … sees the line” follows one edge and stops when its second sensor sees a line; this block keeps the line between both sensors and stops when both see one.',
      },
      {
        type: 'mp_line_up',
        words: 'line up on the line going forward with D on the left and C on the right',
        shape: 'step',
        what: `Drives to the line, forward or backward, with two colour sensors, one on each side of the robot. Each wheel moves towards the line’s edge under the sensor on its own side, slower as it gets near and back if it goes over, until both sensors are on the edge: the robot ends square to the line. Afterwards the robot counts its distance and its turns from here. If the sensors find no line within ${LINE_SEARCH_DEFAULT_MM} mm (${LINE_NAMES.searchMm} in Config), the robot stops, beeps and says so in the Monitor. The next block waits until the robot has lined up.`,
        when: 'To start again square to a line across the way, when drives and turns have added up their small errors. Drive close to the line first, roughly facing it, with “move … mm” or the Mats page’s Path tab. With the sensors 32 mm apart it ends within about 2.5° of square; further apart, squarer.',
        python: 'line_up(colour_sensor_d, colour_sensor_c, 1)',
        alike:
          '“move … until … sees the line” stops with one sensor on the line, at whatever angle the robot came; this block turns the robot square to the line with two.',
      },
      {
        type: 'mp_square_wall',
        words: 'square up on the wall going backward for 1 seconds',
        shape: 'step',
        what: `Both wheels push towards the wall for so many seconds, at ${WALL_PUSH_DEFAULT} % power (${WALL_NAMES.push} in Config), so the robot comes to lie flat against it; then it stops. Afterwards the robot counts its distance and its turns from here. It pushes for a time and does not drive the whole way to the wall, so drive close to it first. The next block waits until the push is over.`,
        when: 'To start again from a known place when drives and turns have added up their small errors: square to the wall, at a known distance from it. Put a “move backward … mm” before it that stops the robot close to the wall, or plan the drive on the Mats page’s Path tab, which works out the distance. Drive away from the wall before you turn.',
        python: 'square_on_wall(-1, 1000)',
        alike:
          '“move backward for 1 seconds” drives at the movement speed and counts on from where the robot was; this block pushes with a set power, then counts from here.',
      },
      {
        type: 'mp_move_stalled',
        words: 'the robot is stuck',
        shape: 'question',
        what: 'True when the robot is told to drive but something stops it, such as the wall or a heavy object: it moves slower than 20 degrees of its wheels a second for 0.2 seconds, by the same rule as “motor … is stalled”.',
        when: 'To back up until the wall stops the robot, however far away it is: “start moving backward”, “wait until the robot is stuck”, “stop moving”. The toolbox offers the three together. On the Mats page it needs Physics on the Run tab.',
        python: 'robot.stalled()',
        alike:
          '“square up on the wall” pushes each wheel for a set time, so the robot lies flat even when it meets the wall turned; this block finds the wall, however far it is. Use both: back up until the robot is stuck, then square up for half a second.',
      },
      {
        type: 'mp_move_start',
        words: 'start moving forward',
        shape: 'step',
        what: 'Starts the robot driving and goes straight on to the next block. The robot keeps going until “stop moving”.',
        when: 'To drive until something happens, for example with “wait until” the colour sensor sees black.',
        python: 'robot.drive(robot.settings()[0], 0)',
        alike: '“move forward for” drives a set distance and waits for it.',
      },
      {
        type: 'mp_move_start_steering',
        words: 'start moving, steering right 30',
        shape: 'step',
        what: 'Like “start moving”, in a curve: -100 spins left, 0 goes straight, 100 spins right.',
        when: 'To drive in a curve, or to follow a line by changing the steering as you go.',
        python: 'drive_with_steering(30)',
      },
      {
        type: 'mp_move_stop',
        words: 'stop moving',
        shape: 'step',
        what: 'Stops the robot’s wheels. The program goes on.',
        when: 'After “start moving”. The toolbox also offers it with “wait 1 seconds” under it.',
        python: 'robot.brake()',
        alike: '“stop the program” ends the whole program.',
      },
      {
        type: 'mp_move_speed',
        words: 'set movement speed to 50 %',
        shape: 'step',
        what: 'How fast the robot drives and turns from now on, in % of its top speed.',
        when: 'Slower for exact moves, faster for long straight runs.',
        python: 'set_movement_speed(50)',
      },
      {
        type: 'mp_move_motors',
        words: 'set movement motors A + B',
        shape: 'step',
        what: 'Which ports the left and the right wheel motor are on.',
        when: 'Only when no robot is chosen, or to try other ports. A chosen robot already knows them.',
        python: 'LEFT_WHEEL_PORT = Port.A\nRIGHT_WHEEL_PORT = Port.B',
      },
      {
        type: 'mp_move_wheels',
        words: 'set wheel size 56 mm, wheels 112 mm apart',
        shape: 'step',
        what: 'The wheels’ size and how far apart they are, so that distances and turns come out right.',
        when: 'Only when no robot is chosen, or to try other numbers.',
        python: 'WHEEL_DIAMETER_MM = 56\nAXLE_TRACK_MM = 112',
      },
    ],
  },
  {
    name: 'Motors',
    id: 'motors',
    colour: C.output,
    about:
      'Motors named by their ports: an arm, a lift, a wheel on its own. Tap the port to choose it. ⊕ on “run for”, “start” and “stop” adds a motor, so several turn at the same time.',
    blocks: [
      {
        type: 'mp_motor_run_for',
        words: 'motor A run clockwise for 1 rotations',
        shape: 'step',
        what: 'Turns a motor by rotations, degrees or seconds, clockwise or anticlockwise. The next block waits until it is done. ⊕ adds a motor with its own port and direction (⊖ takes the last one off): all of them start at the same time, each at its own speed, and the next block waits for every one.',
        when: 'For arms and tools that move a set amount; with ⊕, for a part with two motors, such as a lift or a claw driven from both sides (motors that face each other need opposite directions).',
        python: 'motor_a.run_angle(motor_a_speed, 360)',
        alike:
          'Advanced › Output “motor run at … for …” does the same with a speed in °/s and a choice of how it stops.',
      },
      {
        type: 'mp_motor_start',
        words: 'motor A start clockwise',
        shape: 'step',
        what: 'Starts a motor turning and goes on to the next block at once. It keeps turning until “motor stop”. ⊕ adds a motor, with its own port and direction, that starts at the same time.',
        when: 'For something that turns while the program does other things, like a spinner.',
        python: 'motor_a.run(motor_a_speed)',
      },
      {
        type: 'mp_motor_stop_simple',
        words: 'motor A stop',
        shape: 'step',
        what: 'Stops the motor. ⊕ adds a motor that stops at the same time.',
        when: 'After “motor start”.',
        python: 'motor_a.brake()',
      },
      {
        type: 'mp_motor_set_speed',
        words: 'set motor A speed to 75 %',
        shape: 'step',
        what: 'How fast this motor’s other blocks turn it from now on, in % of its top speed.',
        when: 'When an arm should move slower or faster.',
        python: 'motor_a_speed = motor_a.control.limits()[0] * 75 // 100',
      },
      {
        type: 'mp_motor_position',
        words: 'motor A position (°)',
        shape: 'value',
        // A SPIKE motor's position starts at its absolute position, its own 0 mark: `Motor()` has
        // `reset_angle=True` by default
        // (https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/common/pb_type_motor.c#L84),
        // which resets the angle to the absolute position
        // (https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/src/servo.c#L326).
        // The simulation starts every motor at 0 (ADR 0010, "motor go to position", 4).
        what: 'Where the motor is, in degrees from its 0: the place of the last “set position”. Until you set one, a SPIKE motor counts from the 0 mark on the motor itself, not from where it was when the program started.',
        when: 'To know where an arm is, or how far a wheel has rolled. Set the position to 0 first, where you want 0 to be.',
        python: 'motor_a.angle()',
        alike: 'Advanced › Input “motor angle” reads the same.',
      },
      {
        type: 'mp_motor_reset_position',
        words: 'set motor A position to 0',
        shape: 'step',
        what: 'Makes the motor count its position from this number.',
        when: 'To start counting from here, for example with an arm held in its lowest place.',
        python: 'motor_a.reset_angle(0)',
      },
      {
        type: 'mp_motor_run_to',
        words: 'motor A go to position 0 °',
        shape: 'step',
        what: 'Turns the motor to this position, in degrees from where its position was set to 0, whichever way it has to turn, then holds it there. The next block waits until it is there.',
        when: 'To bring an arm or a claw back to the same place every time: open the claw to 0 after letting go, and it is just as open for the next parcel. Set the position to 0 first, where you want 0 to be.',
        python: 'motor_a.run_target(motor_a_speed, 0)',
        alike:
          '“motor run for” turns by an amount from wherever the motor is; this one goes to a place.',
      },
      {
        type: 'mp_motor_run_until_stalled',
        words: `motor A run clockwise until it stalls, strength ${STALL_STRENGTH_DEFAULT} %`,
        shape: 'step',
        what: 'Turns a motor until something stops it, then holds it there. A motor stalls when it is told to turn but turns slower than 20 degrees a second for 0.2 seconds. The next block waits until then. Strength is how hard it may push, from 1 to 100 %. One motor at a time.',
        when: 'For a claw that closes on an object, or an arm or a lift that goes to its end, wherever that is. Less strength grips more gently. On the Mats page, with Physics on, a wheel motor stalls against a wall or a solid object, and the motor of a moving part set on the Robots page stalls when the part presses on something.',
        python: `motor_a.run_until_stalled(motor_a_speed, then=Stop.HOLD, duty_limit=${STALL_STRENGTH_DEFAULT})`,
        alike: '“motor run for” turns a set amount; this one turns until something stops it.',
      },
      {
        type: 'mp_motor_stalled',
        words: 'motor A is stalled',
        shape: 'question',
        what: 'True when the motor is told to turn but something stops it, by the same rule as “until it stalls”.',
        when: 'To find out that something blocks a motor that “motor start” turns, for example in “wait until”, then stop it.',
        python: 'motor_a.stalled()',
      },
    ],
  },
  {
    name: 'Light',
    id: 'light',
    colour: C.light,
    about:
      'The 5×5 lights on the hub, and the light in its centre button. Pictures appear the right way up with ports A and B at the top.',
    blocks: [
      {
        type: 'mp_light_show_for',
        words: 'show picture for 2 seconds',
        shape: 'step',
        what: 'Shows a picture you draw on the 5×5 lights, waits, then turns the lights off.',
        when: 'To show a picture for a moment. Tap the picture to draw it.',
        python: 'hub.display.icon([…])\nwait(2000)\nhub.display.off()',
      },
      {
        type: 'mp_light_show',
        words: 'show picture',
        shape: 'step',
        what: 'Shows a picture you draw on the 5×5 lights and leaves it on.',
        when: 'To show a picture until something else is shown, or “turn off the lights”.',
        python: 'hub.display.icon([…])',
      },
      {
        type: 'mp_light_write',
        words: 'write “Hello”',
        shape: 'step',
        what: 'Shows text on the hub’s 5×5 lights, one letter at a time (half a second each). The next block waits until the last letter. English letters, digits and signs only: other letters stop the program with an error.',
        when: 'To show a word or a number on the robot itself, such as a score. No computer needed.',
        python: "hub.display.text('Hello')",
        alike: '“print” (Sensors) sends text to the Monitor on the computer, not to the hub.',
      },
      {
        type: 'mp_light_off',
        words: 'turn off the lights',
        shape: 'step',
        what: 'Turns off all 25 lights.',
        when: 'After “show picture”.',
        python: 'hub.display.off()',
      },
      {
        type: 'mp_light_pixel',
        words: 'light column 3 row 3 at 100 %',
        shape: 'step',
        what: 'Lights one of the 25 lights, as bright as you choose. Column 1 is on the left, row 1 at the top. A variable or a sum can go in for a number. Outside 1 to 5 nothing lights; 2.7 counts as 3.',
        when: 'To draw with single lights, for example a line that grows: “set dot to 1”, then in “repeat 5 times” put “light column dot row 3 at 100 %”, “wait 0.2 seconds” and “change dot by 1”.',
        python: 'hub.display.pixel(2, 2, 100)',
      },
      {
        type: 'mp_light_button',
        words: 'set button light to green',
        shape: 'step',
        what: 'Colours the light in the hub’s centre button.',
        when: 'To show what the robot is doing, for example red while it waits.',
        python: 'hub.light.on(Color.GREEN)',
        alike: 'Advanced › Output “hub light” is the same block.',
      },
      {
        type: 'mp_light_button_off',
        words: 'turn off the button light',
        shape: 'step',
        what: 'Turns off the centre button’s light.',
        when: 'After “set button light to”.',
        python: 'hub.light.off()',
      },
    ],
  },
  {
    name: 'Sound',
    id: 'sound',
    colour: C.sound,
    about: 'The hub’s speaker.',
    blocks: [
      {
        type: 'mp_sound_note',
        words: 'play note C (do) for 0.5 seconds',
        shape: 'step',
        what: 'Plays a musical note, then the next block runs.',
        when: 'For tunes: put several notes one under another.',
        python: 'hub.speaker.beep(262, 500)',
      },
      {
        type: 'mp_sound_beep',
        words: 'beep',
        shape: 'step',
        what: 'A short beep.',
        when: 'To hear that the robot got somewhere in the program.',
        python: 'hub.speaker.beep()',
        alike: 'Advanced › Output “beep … Hz for … ms” lets you choose the pitch and the length.',
      },
      {
        type: 'mp_sound_volume',
        words: 'set volume to 100 %',
        shape: 'step',
        what: 'How loud the sounds after it are.',
        when: 'At the start of a program, for a quiet room.',
        python: 'hub.speaker.volume(100)',
      },
    ],
  },
  {
    name: 'Control',
    id: 'control',
    colour: C.flow,
    about: 'Waiting, repeating, and doing things at the same time.',
    blocks: [
      {
        type: 'mp_wait_seconds',
        words: 'wait 1 seconds',
        shape: 'step',
        what: 'Does nothing for a while, then the next block runs. Motors that were started keep going.',
        when: 'To let something happen, or to slow a program down. The search finds it as “sleep” too.',
        python: 'wait(1000)',
        alike: 'Advanced › Flow “wait 1000 ms” is the same, in milliseconds.',
        alsoIn: ['Advanced › Flow'],
      },
      {
        type: 'controls_repeat_ext',
        words: 'repeat 4 times',
        shape: 'wrap',
        what: 'Does the blocks inside a number of times.',
        when: 'For things that repeat, like the four sides of a square.',
        python: 'for count in range(4):\n    …',
        alsoIn: ['Advanced › Flow'],
      },
      {
        type: 'mp_forever',
        words: 'repeat forever',
        shape: 'wrap',
        what: 'Does the blocks inside again and again until the program is stopped. Nothing can go under it.',
        when: 'For a robot that keeps checking its sensors or the controller.',
        python: 'while True:\n    …',
        alike: '“repeat while” stops repeating when its question becomes false.',
        alsoIn: ['Advanced › Flow'],
      },
      {
        type: 'controls_if',
        words: 'if … do …',
        shape: 'wrap',
        what: 'Does the blocks inside only when the question is true. The ⚙ adds “else if” and “else”.',
        when: 'To decide something. Conditions has the questions to ask.',
        python: 'if …:\n    …',
        alsoIn: ['Conditions', 'Advanced › Flow'],
      },
      {
        type: 'controls_if',
        words: 'if … do … else …',
        shape: 'wrap',
        what: 'Does the blocks under “do” when the question is true, else the blocks under “else”.',
        when: 'To choose between two things, such as turning left or right.',
        python: 'if …:\n    …\nelse:\n    …',
        alsoIn: ['Conditions', 'Advanced › Flow'],
      },
      {
        type: 'mp_wait_until',
        words: 'wait until …',
        shape: 'step',
        what: 'Waits until the question is true, then the next block runs.',
        when: 'To wait for a sensor or a button, for example after “start moving”.',
        python: 'while not …:\n    wait(10)',
        alsoIn: ['Advanced › Flow'],
      },
      {
        type: 'controls_whileUntil',
        words: 'repeat while …',
        shape: 'wrap',
        what: 'Does the blocks inside again and again, as long as the question is true.',
        when: 'To keep doing something until a sensor says to stop.',
        python: 'while …:\n    …',
        alsoIn: ['Advanced › Flow'],
      },
      {
        type: 'mp_at_once',
        words: 'at the same time, wait for all: do … and …',
        shape: 'wrap',
        what: 'Does the blocks in each place at the same time. “wait for all”: the program goes on below when every place is done. “until the first one finishes”: when one place is done, the others stop, with their motors. ⊕ adds a place (up to 4), ⊖ removes the last one.',
        when: 'To save time, such as opening the claw while the robot drives, or to give something a time limit. The same motor in two places works, but the later command takes over: the block says so.',
        python:
          'async def part_1():\n    …\n\nasync def part_2():\n    …\n\nawait multitask(part_1(), part_2())',
        alike:
          'One “motor … run for” with ⊕ turns several motors together; “at the same time” runs whole lists of blocks together. A program that uses it runs with run_task, so its Python awaits each move.',
        alsoIn: ['Advanced › Flow'],
      },
      {
        type: 'mp_stop_program',
        words: 'stop the program',
        shape: 'step',
        what: 'Ends the program, as the Stop button does. Every motor stops.',
        when: 'To end a program from the inside, for example when a button is pressed.',
        python: 'raise SystemExit',
        alike: '“stop moving” stops only the wheels; “break out of loop” leaves only the loop.',
        alsoIn: ['Advanced › Flow'],
      },
    ],
  },
  {
    name: 'Conditions',
    id: 'conditions',
    colour: C.flow,
    about:
      'Deciding: “if”, “else”, “switch on”, and the questions to ask. A question block is true or false.',
    blocks: [
      {
        type: 'controls_if',
        words: 'if … do … else if … do … else …',
        shape: 'wrap',
        what: 'Asks one question after another and does the first case whose question is true, or “else” when none is.',
        when: 'For more than two choices.',
        python: 'if …:\n    …\nelif …:\n    …\nelse:\n    …',
        alsoIn: ['Advanced › Flow'],
      },
      {
        type: 'mp_switch',
        words: 'switch on colour sensor D colour case red do … case blue do … otherwise',
        shape: 'wrap',
        what: 'Reads one thing once, such as the colour the sensor sees, then does the case that matches, or “otherwise”. ⊕ adds a case, ⊖ removes the last one.',
        when: 'When every case asks the same thing, like one case per colour.',
        python:
          'switch_value = colour_sensor_d.color()\nif switch_value == Color.RED:\n    …\nelif switch_value == Color.BLUE:\n    …',
        alike: '“if … else if” asks a different question in each case.',
        alsoIn: ['Advanced › Flow'],
      },
      {
        type: 'mp_sensor_color_is',
        words: 'colour sensor D sees red',
        shape: 'question',
        what: 'True when the colour sensor sees that colour.',
        when: 'With “if” or “wait until”, for coloured lines and bricks.',
        python: 'colour_sensor_d.color() == Color.RED',
        alsoIn: ['Sensors'],
      },
      {
        type: 'mp_sensor_closer',
        words: 'distance sensor E is closer than 100 mm',
        shape: 'question',
        what: 'True when something is nearer to the distance sensor than that.',
        when: 'To stop before a wall or find an object.',
        python: 'distance_sensor_e.distance() < 100',
        alsoIn: ['Sensors'],
      },
      {
        type: 'mp_sensor_pressed',
        words: 'touch sensor F is pressed',
        shape: 'question',
        what: 'True while the touch sensor’s button is pushed in (with a force of 3 newtons or more).',
        when: 'For a start button, or to feel a wall.',
        python: 'touch_sensor_f.pressed()',
        alike: 'Advanced › Input “is touched” is true at the lightest touch.',
        alsoIn: ['Sensors'],
      },
      {
        type: 'mp_hub_button',
        words: 'hub left button is pressed',
        shape: 'question',
        what: 'True while that button on the hub is pressed: left, right or Bluetooth. The centre button is not offered: it stops the program.',
        when: 'To start something by pressing the hub.',
        python: 'Button.LEFT in hub.buttons.pressed()',
        alsoIn: ['Sensors', 'Advanced › Input'],
      },
      {
        type: 'logic_compare',
        words: '0 = 50',
        shape: 'question',
        what: 'Compares two numbers: equal, not equal, smaller, bigger.',
        when: 'To ask about a number, such as “reflection < 40”.',
        python: '0 == 50',
        alsoIn: ['Operators', 'Advanced › Flow'],
      },
      {
        type: 'logic_operation',
        words: '… and …',
        shape: 'question',
        what: '“and” is true when both questions are true; “or” when at least one is.',
        when: 'To ask two things at once.',
        python: '… and …',
        alsoIn: ['Operators', 'Advanced › Flow'],
      },
      {
        type: 'logic_negate',
        words: 'not …',
        shape: 'question',
        what: 'True when the question inside is false.',
        when: 'To turn a question round: “not touch sensor is pressed”.',
        python: 'not …',
        alsoIn: ['Operators', 'Advanced › Flow'],
      },
      {
        type: 'logic_boolean',
        words: 'true',
        shape: 'question',
        what: 'Always true (or always false: tap it).',
        when: 'Rarely: to try a part of a program.',
        python: 'True',
        alsoIn: ['Advanced › Flow'],
      },
      {
        type: 'mp_sensor_color',
        words: 'colour sensor D colour',
        shape: 'value',
        what: 'The colour the sensor sees, as a value.',
        when: 'In “switch on”, or to print what it sees.',
        python: 'colour_sensor_d.color()',
      },
      {
        type: 'mp_color',
        words: 'red',
        shape: 'value',
        what: 'A colour.',
        when: 'For a case of “switch on”, or to compare with what the sensor sees.',
        python: 'Color.RED',
      },
    ],
  },
  {
    name: 'Sensors',
    id: 'sensors',
    colour: C.input,
    about:
      'What the sensors and the hub measure, named by port. The questions (true or false) are in Conditions too.',
    blocks: [
      {
        type: 'mp_sensor_reflection',
        words: 'colour sensor D reflection (%)',
        shape: 'value',
        what: 'How much of the sensor’s own light comes back: low on black, high on white.',
        when: 'To follow a line: compare it with a number between the two.',
        python: 'colour_sensor_d.reflection()',
      },
      {
        type: 'mp_sensor_distance',
        words: 'distance sensor E distance (mm)',
        shape: 'value',
        what: 'How far away the nearest thing in front of the sensor is, in millimetres; 2000 when nothing is in range.',
        when: 'To keep a distance, or to print it and see.',
        python: 'distance_sensor_e.distance()',
      },
      {
        type: 'mp_sensor_force',
        words: 'touch sensor F force (N)',
        shape: 'value',
        what: 'How hard the touch sensor is pushed, in newtons.',
        when: 'To tell a soft push from a hard one.',
        python: 'touch_sensor_f.force()',
      },
      {
        type: 'mp_hub_tilt',
        words: 'hub tilt pitch (°)',
        shape: 'value',
        what: 'How far the hub is tilted, in degrees: pitch (front up or down) or roll (side to side).',
        when: 'To notice a ramp, or to steer by tilting the hub.',
        python: 'hub.imu.tilt()[0]',
        alsoIn: ['Advanced › Input'],
      },
      {
        type: 'mp_timer',
        words: 'timer (ms)',
        shape: 'value',
        what: 'The milliseconds since the program started or the timer was reset.',
        when: 'To do something for a time while checking sensors, or to time a run.',
        python: 'timer.time()',
        alsoIn: ['Advanced › Input'],
      },
      {
        type: 'mp_timer_reset',
        words: 'reset timer',
        shape: 'step',
        what: 'Starts the timer again from 0.',
        when: 'Just before something you want to time.',
        python: 'timer.reset()',
        alsoIn: ['Advanced › Input'],
      },
      {
        type: 'mp_plot',
        words: 'plot distance = …',
        shape: 'step',
        what: 'Draws a value as a line in the Plotter on the computer, with the name you give it.',
        when: 'To see a sensor change while the robot moves.',
        python: 'print("distance:", …)',
        alike: '“print” writes the value in the Monitor instead.',
        alsoIn: ['Controller', 'Advanced › Other'],
      },
      {
        type: 'mp_print',
        words: 'print “Hello”',
        shape: 'step',
        what: 'Sends text or a number to the computer: it appears in the Monitor on the page. Nothing shows on the hub. Without the page connected, it goes nowhere and the program carries on.',
        when: 'To check what a sensor reads, or where your program has got to.',
        python: "print('Hello')",
        alike: '“write” (Light) shows text on the hub’s lights instead.',
        alsoIn: ['Advanced › Other'],
      },
    ],
  },
  {
    name: 'Where am I',
    id: 'where-am-i',
    colour: C.navigator,
    about:
      'The robot keeps track of where it is on the mat all the time, like a navigator: how far its wheels drive, in the direction its gyro says, put right each time a colour sensor crosses a black line whose place you gave. Where it thinks it is: x and y in mm from the mat’s bottom left corner, facing in degrees (0° to the right, 90° up). It needs the program’s robot (the Robots page) to know where its colour sensors are.',
    blocks: [
      {
        type: 'mp_nav_start',
        words: 'keep track of where I am: start at x 200 mm y 300 mm facing 0°',
        shape: 'step',
        what: 'Starts the navigator from this place, and makes the robot steer by its gyro. It goes on working out where the robot is while the program runs, beside it, until the program ends. Used again later, it says “I am here now”, for example after squaring up on a wall.',
        when: 'First, before the robot moves, with where the robot stands on the mat.',
        python: 'nav_start(200, 300, 0)',
      },
      {
        type: 'mp_nav_line',
        words: 'a line at x = 600 mm',
        shape: 'step',
        what: 'A black line whose place you know: “x = 600” runs up the mat 600 mm from its left edge, “y = 300” across it 300 mm from the bottom. Each time a colour sensor reaches it, the robot puts its x or y right. A line it does not expect (more than 80 mm from where it thinks the line is) is ignored.',
        when: 'After “keep track of where I am”, one for each black line on the mat that the robot will cross.',
        python: "nav_line('x', 600)",
      },
      {
        type: 'mp_nav_where',
        words: 'where I am: x (mm)',
        shape: 'value',
        what: 'Where the robot thinks it is: its x or y in mm, or which way it faces in degrees.',
        when: 'To decide by where the robot is, or to show it on the hub.',
        python: 'nav_x()',
      },
      {
        type: 'mp_nav_drive_to',
        words: 'drive to x 800 mm y 300 mm',
        shape: 'step',
        what: 'Turns to face the place, then drives straight to it, by where the robot thinks it is. If a line put it right on the way, it turns and drives the rest.',
        when: 'To go to a place on the mat instead of counting millimetres and degrees.',
        python: 'nav_drive_to(800, 300)',
        alike: '“move” drives a distance from wherever the robot is; this one drives to a place.',
      },
      {
        type: 'mp_nav_face',
        words: 'turn to face 90°',
        shape: 'step',
        what: 'Turns the shorter way until the robot faces this way: 0° to the right of the mat, 90° up, 180° left, 270° down.',
        when: 'To face a way on the mat whichever way the robot faces now.',
        python: 'nav_face(90)',
        alike: '“turn” turns by an angle; this one turns to a way.',
      },
    ],
  },
  {
    name: 'Controller',
    id: 'controller',
    colour: C.controller,
    about:
      'Drive with an Xbox controller. The hub reads the controller itself; the Controller panel on the page shows what it reads. Menu (☰) always stops the program.',
    blocks: [
      {
        type: 'mp_ctrl_use',
        words: 'use the controller Xbox',
        shape: 'step',
        what: 'Chooses the controller. The program connects to it before anything else: the hub light blinks blue while it looks, then turns green and beeps twice. The first time, hold the controller’s pair button until its Xbox button flashes fast; after that, turning it on with the Xbox button is enough.',
        when: 'At the top of a program that uses the controller. The toolbox offers it ready to drive, with “repeat forever” and “drive with the controller”; add motor blocks yourself, for motors you have plugged in.',
        python: 'controller = XboxController(timeout=CONTROLLER_SEARCH_MS)',
      },
      {
        type: 'mp_ctrl_drive',
        words: 'drive with the controller: one stick',
        shape: 'step',
        what: 'Drives the robot from the sticks, once: “one stick” drives and turns with the left stick, “two sticks (tank)” gives each side a stick, “racing” uses the triggers to go.',
        when: 'Inside “repeat forever”.',
        python: 'drive_with_controller("one stick")',
      },
      {
        type: 'mp_ctrl_motor',
        words: 'A ↻ and B ↺ runs motors C ↻',
        shape: 'step',
        what: 'Turns one or more motors from a control: a pair of buttons, a stick or the triggers. Tap a motor to add it (↻), again to turn it the other way (↺), again to remove it. With a stick or the triggers, the motors turn faster the further you push. Each chosen port needs a motor plugged in: with nothing there, the program stops as soon as it starts.',
        when: 'Inside “repeat forever”, for an arm or a tool. For two motors that work together, choose both: “triggers RT ↻ and LT ↺” then runs them with RT one way and LT the other.',
        python:
          'run_motor_with_controller(0, motor_c, motor_c_speed, controller_pair(Button.A, Button.B))',
      },
      {
        type: 'mp_ctrl_rumble',
        words: 'rumble the controller short',
        shape: 'step',
        what: 'Shakes the controller: short, long or twice.',
        when: 'To feel that something happened, such as the robot reaching a wall.',
        python: 'controller_rumble(150, 1)',
      },
      {
        type: 'mp_ctrl_pressed',
        words: 'button A is pressed',
        shape: 'question',
        what: 'True all the time a controller button is held down.',
        when: 'For something that happens while you hold the button.',
        python: 'controller_pressed(Button.A)',
        alike: '“was just pressed” is true once per press.',
      },
      {
        type: 'mp_ctrl_clicked',
        words: 'button A was just pressed',
        shape: 'question',
        what: 'True once each time a controller button goes down.',
        when: 'To count presses, or to switch something on and off with one button.',
        python: 'controller_just_pressed(0, Button.A)',
      },
      {
        type: 'mp_ctrl_value',
        words: 'controller left stick ↕',
        shape: 'value',
        what: 'A stick from -100 to 100, or a trigger from 0 to 100.',
        when: 'To use a stick or a trigger for anything you like, or to plot it.',
        python: 'controller_value(1)',
      },
    ],
  },
  {
    name: 'Messages',
    id: 'messages',
    colour: C.messages,
    about:
      'Robots that tell each other things, over the hub’s radio. Each robot sends on its own channel and hears the other’s; in a Learn level with two robots, MatPilot gives each robot its channels.',
    blocks: [
      {
        type: 'mp_message_send',
        words: 'send message “go”',
        shape: 'step',
        what: 'Sends a word or a number to the other robot. The robot keeps sending it until it sends another message, so the other robot can look for it later. A word is at most 24 letters.',
        when: 'To tell the other robot it is its turn, that a path is clear, or what colour a card is.',
        python: "radio.broadcast('go')",
      },
      {
        type: 'mp_message_wait',
        words: 'wait until message “go”',
        shape: 'step',
        what: 'Waits until the other robot is sending this message, then the next block runs.',
        when: 'To wait for your turn. Two robots that each wait for the other to speak first wait for ever: one has to send first.',
        python: "while not radio.observe(RADIO_HEAR_CHANNEL) == 'go':\n    wait(10)",
        alike: '“wait until” waits for any question; this one waits for a message.',
      },
      {
        type: 'mp_message_last',
        words: 'last message',
        shape: 'value',
        what: 'What the other robot is sending now: a word or a number. Before anything comes, or a second after the other robot stops sending, it is None, which equals no word and no number.',
        when: 'To use a number the other robot sends, such as the colour it saw. Compare it with =.',
        python: 'radio.observe(RADIO_HEAR_CHANNEL)',
      },
    ],
  },
  {
    name: 'Operators',
    id: 'operators',
    colour: C.data,
    about: 'Numbers and text. The comparing blocks (=, and, not) are in Conditions too.',
    blocks: [
      {
        type: 'math_number',
        words: '0',
        shape: 'value',
        what: 'A number you type.',
        when: 'Anywhere a number goes.',
        python: '0',
        alsoIn: ['Advanced › Data'],
      },
      {
        type: 'math_arithmetic',
        words: '1 + 1',
        shape: 'value',
        what: 'Adds, subtracts, multiplies or divides two numbers.',
        when: 'To work something out, such as half of a distance.',
        python: '1 + 1',
        alsoIn: ['Advanced › Data'],
      },
      {
        type: 'math_random_int',
        words: 'random integer from 1 to 10',
        shape: 'value',
        what: 'A whole number picked by chance, each time the block runs.',
        when: 'For games, or a robot that wanders.',
        python: 'random.randint(1, 10)',
        alsoIn: ['Advanced › Data'],
      },
      {
        type: 'math_round',
        words: 'round 3.1',
        shape: 'value',
        what: 'The nearest whole number (round up or down: tap it).',
        when: 'To show a tidy number.',
        python: 'round(3.1)',
        alsoIn: ['Advanced › Data'],
      },
      {
        type: 'math_modulo',
        words: 'remainder of 10 ÷ 3',
        shape: 'value',
        what: 'What is left over after dividing.',
        when: 'To do something every second or third time.',
        python: '10 % 3',
        alsoIn: ['Advanced › Data'],
      },
      {
        type: 'text_join',
        words: 'create text with … …',
        shape: 'value',
        what: 'Joins pieces of text, and numbers, into one text.',
        when: 'To print or write something like “score 5”.',
        python: "'' + ''",
        alsoIn: ['Advanced › Data'],
      },
    ],
  },
  {
    name: 'Variables',
    id: 'variables',
    colour: C.variables,
    about:
      'A variable is a name for a number or a text that can change, such as a score. Press “Create variable…” to make one. A variable belongs to its tab; a shared variable can be used in every tab.',
    blocks: [
      {
        type: 'variables_set',
        words: 'set count to …',
        shape: 'step',
        what: 'Gives the variable a value.',
        when: 'To start counting, or to remember a reading.',
        python: 'count = 0',
      },
      {
        type: 'math_change',
        words: 'change count by …',
        shape: 'step',
        what: 'Adds a number to the variable (a negative number takes away).',
        when: 'To count laps or points.',
        python: 'count += 1',
      },
      {
        type: 'variables_get',
        words: 'count',
        shape: 'value',
        what: 'The variable’s value now.',
        when: 'Anywhere a number or a text goes.',
        python: 'count',
      },
      {
        type: 'mp_shared_set',
        words: 'shared set laps to …',
        shape: 'step',
        what: 'Gives a shared variable a value. Every tab sees the same value.',
        when: 'Only when several tabs need the same number; otherwise give a function an input.',
        python: 'laps = 0',
        colour: C.sharedVariables,
      },
      {
        type: 'mp_shared_change',
        words: 'shared change laps by …',
        shape: 'step',
        what: 'Adds a number to a shared variable.',
        when: 'To count something in one tab and read it in another.',
        python: 'laps += 1',
        colour: C.sharedVariables,
      },
      {
        type: 'mp_shared_get',
        words: 'shared laps',
        shape: 'value',
        what: 'A shared variable’s value now.',
        when: 'Anywhere a number or a text goes.',
        python: 'laps',
        colour: C.sharedVariables,
      },
    ],
  },
  {
    name: 'Lists',
    id: 'lists',
    colour: C.lists,
    about:
      'A list is one name for many things, kept in order: a shopping list, the turns of a route, the places an arm was taught. The first thing is item 1. A list starts empty each time the program starts, and belongs to its tab. Press “Create list…” to name one, or drag a block out: it makes “my_list”.',
    blocks: [
      {
        type: 'mp_list_add',
        words: 'add 90 to my_list',
        shape: 'step',
        what: 'Puts a number, a text or a colour at the end of the list.',
        when: 'To remember one more: the next turn of a route, or where an arm is now.',
        python: 'list_add(my_list, 90)',
      },
      {
        type: 'mp_list_each',
        words: 'for each item in my_list …',
        shape: 'wrap',
        what: 'Runs the blocks inside once for each thing in the list, from the first to the last. The variable is that thing: use it in the blocks inside.',
        when: 'To do the whole list: drive every turn, or go to every place the arm was taught.',
        python: 'for item in list(my_list):\n    …',
      },
      {
        type: 'mp_list_item',
        words: 'item 1 of my_list',
        shape: 'value',
        what: 'The thing at this place. The first is item 1, the next is item 2. If there is no such item, the program says so and stops, with every motor.',
        when: 'To use one thing out of the list, such as the third stop.',
        python: 'list_item(my_list, 1)',
      },
      {
        type: 'mp_list_count',
        words: 'how many in my_list',
        shape: 'value',
        what: 'How many things the list has now. An empty list has 0.',
        when: 'To show how many places are remembered, or to repeat until nothing is left.',
        python: 'len(my_list)',
      },
      {
        type: 'mp_list_take',
        words: 'take out the first of my_list',
        shape: 'value',
        what: 'Gives the first thing, or the last, and takes it out of the list: the list is one shorter. If the list is empty, the program says so and stops, with every motor.',
        when: 'First: a queue, the one who came first goes first. Last: going back, the last turn is undone first.',
        python: 'list_take_first(my_list)',
      },
      {
        type: 'mp_list_set',
        words: 'set item 1 of my_list to 0',
        shape: 'step',
        what: 'Puts another thing at this place. The list stays as long as it was.',
        when: 'To correct one thing: teach the second place again without losing the others.',
        python: 'list_set(my_list, 1, 0)',
      },
      {
        type: 'mp_list_clear',
        words: 'clear my_list',
        shape: 'step',
        what: 'Takes everything out of the list, so it is empty.',
        when: 'To start again, for example before teaching the arm a new dance.',
        python: 'my_list.clear()',
      },
    ],
  },
  {
    name: 'Functions',
    id: 'functions',
    colour: C.functions,
    about:
      'Make blocks of your own. Keep them in their own tab (the + beside “main”) so long programs stay tidy.',
    blocks: [
      {
        type: 'mp_func_define',
        words: 'define square with side',
        shape: 'hat',
        what: 'A new block of your own, made of the blocks inside it. ⊕ gives it an input, like the length of a side.',
        when: 'For something your program does more than once, such as driving a square.',
        python: 'def square(side):\n    …',
      },
      {
        type: 'mp_func_call',
        words: 'square side 200',
        shape: 'step',
        what: 'Runs your block, with the inputs you give it.',
        when: 'Wherever the program should do it. Functions lists every block you made.',
        python: 'square(200)',
      },
      {
        type: 'mp_func_input',
        words: 'side',
        shape: 'value',
        what: 'The value an input was given, inside its own “define” block.',
        when: 'Inside the define block, where the input’s value is used.',
        python: 'side',
      },
    ],
  },
  {
    name: 'Advanced › Setup',
    id: 'advanced-setup',
    colour: C.setup,
    about:
      'The Advanced blocks give every choice Pybricks has. They name devices you set up here, once, before the program starts.',
    blocks: [
      {
        type: 'mp_setup',
        words: 'set up',
        shape: 'hat',
        what: 'Holds your devices. They are made once, before the program starts.',
        when: 'Before using the Advanced Output and Input blocks. Only the main tab has one.',
        python: '# --- Setup',
      },
      {
        type: 'mp_setup_motor',
        words: 'motor = motor on port A',
        shape: 'step',
        what: 'A motor with a name and a port, and which way it counts as forward.',
        when: 'Inside “set up”, once for each motor.',
        python: 'motor = Motor(MOTOR_PORT)',
      },
      {
        type: 'mp_setup_color_sensor',
        words: 'colour sensor = colour sensor on port D',
        shape: 'step',
        what: 'A colour sensor with a name and a port.',
        when: 'Inside “set up”.',
        python: 'colour_sensor = ColorSensor(COLOUR_SENSOR_PORT)',
      },
      {
        type: 'mp_setup_ultrasonic_sensor',
        words: 'distance sensor = distance sensor on port E',
        shape: 'step',
        what: 'A distance sensor with a name and a port.',
        when: 'Inside “set up”.',
        python: 'distance_sensor = UltrasonicSensor(DISTANCE_SENSOR_PORT)',
      },
      {
        type: 'mp_setup_force_sensor',
        words: 'touch sensor = touch sensor on port F',
        shape: 'step',
        what: 'A touch sensor with a name and a port.',
        when: 'Inside “set up”.',
        python: 'touch_sensor = ForceSensor(TOUCH_SENSOR_PORT)',
      },
    ],
  },
  {
    name: 'Advanced › Output',
    id: 'advanced-output',
    colour: C.output,
    about: 'Motors, lights and sound, with every choice. Motors are named as in “set up”.',
    blocks: [
      {
        type: 'mp_motor_run_angle',
        words: 'motor run at 500 °/s for 360 ° then hold and wait',
        shape: 'step',
        what: 'Turns a motor by an angle at a speed in degrees per second. “then” chooses how it stops: hold (keeps its place), brake or coast (free). Without “wait”, the next block runs at once.',
        when: 'For exact moves of an arm.',
        python: 'motor.run_angle(500, 360)',
        alike: 'Motors › “motor A run for” is the simple one.',
      },
      {
        type: 'mp_motor_run_target',
        words: 'motor run at 500 °/s to angle 0 ° then hold and wait',
        shape: 'step',
        what: 'Turns a motor to a position, wherever it is now.',
        when: 'To put an arm in a known place, such as up or down.',
        python: 'motor.run_target(500, 0)',
      },
      {
        type: 'mp_motor_run_time',
        words: 'motor run at 500 °/s for 1000 ms then hold and wait',
        shape: 'step',
        what: 'Turns a motor for a time.',
        when: 'For something timed rather than measured.',
        python: 'motor.run_time(500, 1000)',
      },
      {
        type: 'mp_motor_run',
        words: 'motor run at 500 °/s',
        shape: 'step',
        what: 'Starts a motor at a speed; it keeps turning until stopped.',
        when: 'Like “motor start”, with the speed in °/s.',
        python: 'motor.run(500)',
      },
      {
        type: 'mp_motor_dc',
        words: 'motor power 50 %',
        shape: 'step',
        what: 'Gives the motor a share of the battery’s power, without keeping a speed.',
        when: 'Rarely: when a motor should push gently, or go as fast as it can.',
        python: 'motor.dc(50)',
      },
      {
        type: 'mp_motor_stop',
        words: 'motor stop (coast)',
        shape: 'step',
        what: 'Stops a motor: coast (lets it spin freely), brake, or hold (keeps its place).',
        when: 'After “motor run”.',
        python: 'motor.stop()',
      },
      {
        type: 'mp_motor_reset_angle',
        words: 'set motor angle to 0 °',
        shape: 'step',
        what: 'Makes the motor count its angle from this number.',
        when: 'Like Motors › “set motor A position”.',
        python: 'motor.reset_angle(0)',
      },
      {
        type: 'mp_hub_light_on',
        words: 'hub light green',
        shape: 'step',
        what: 'Colours the hub’s centre button light.',
        when: 'The same as Light › “set button light to”.',
        python: 'hub.light.on(Color.GREEN)',
      },
      {
        type: 'mp_hub_light_off',
        words: 'hub light off',
        shape: 'step',
        what: 'Turns off the centre button light.',
        when: 'The same as Light › “turn off the button light”.',
        python: 'hub.light.off()',
      },
      {
        type: 'mp_hub_display_icon',
        words: 'hub display happy',
        shape: 'step',
        what: 'Shows one of Pybricks’ ready-made pictures on the 5×5 lights.',
        when: 'For a quick face or arrow. Light › “show picture” lets you draw your own.',
        python: 'hub.display.icon(Icon.HAPPY)',
      },
      {
        type: 'mp_hub_display_number',
        words: 'hub display number 42',
        shape: 'step',
        what: 'Shows a number on the 5×5 lights.',
        when: 'To show a count on the hub.',
        python: 'hub.display.number(42)',
      },
      {
        type: 'mp_hub_display_text',
        words: 'hub display text “Hello”',
        shape: 'step',
        what: 'Shows text on the 5×5 lights, one letter at a time.',
        when: 'The same as Light › “write”.',
        python: "hub.display.text('Hello')",
      },
      {
        type: 'mp_hub_display_off',
        words: 'hub display off',
        shape: 'step',
        what: 'Turns off the 5×5 lights.',
        when: 'The same as Light › “turn off the lights”.',
        python: 'hub.display.off()',
      },
      {
        type: 'mp_hub_beep',
        words: 'beep 500 Hz for 100 ms',
        shape: 'step',
        what: 'A beep at the pitch and for the time you choose.',
        when: 'For sound effects.',
        python: 'hub.speaker.beep(500, 100)',
      },
    ],
  },
  {
    name: 'Advanced › Input',
    id: 'advanced-input',
    colour: C.input,
    about: 'Sensors and motors, named as in “set up”, with every reading Pybricks has.',
    blocks: [
      {
        type: 'mp_motor_angle',
        words: 'motor angle (°)',
        shape: 'value',
        what: 'How far the motor has turned, in degrees.',
        when: 'The same as Motors › “motor A position”.',
        python: 'motor.angle()',
      },
      {
        type: 'mp_motor_speed',
        words: 'motor speed (°/s)',
        shape: 'value',
        what: 'How fast the motor turns now, in degrees per second.',
        when: 'To notice that a motor is stuck (its speed drops).',
        python: 'motor.speed()',
      },
      {
        type: 'mp_color_sees',
        words: 'colour sensor sees red',
        shape: 'question',
        what: 'True when the colour sensor sees that colour.',
        when: 'Like Sensors › “colour sensor D sees red”.',
        python: 'colour_sensor.color() == Color.RED',
      },
      {
        type: 'mp_color_reflection',
        words: 'colour sensor reflection (%)',
        shape: 'value',
        what: 'How much of the sensor’s own light comes back.',
        when: 'Like Sensors › “reflection”.',
        python: 'colour_sensor.reflection()',
      },
      {
        type: 'mp_color_ambient',
        words: 'colour sensor ambient light (%)',
        shape: 'value',
        what: 'How bright the light around the sensor is, with its own light off.',
        when: 'To notice a torch, or the room getting dark.',
        python: 'colour_sensor.ambient()',
      },
      {
        type: 'mp_ultrasonic_distance',
        words: 'distance sensor distance (mm)',
        shape: 'value',
        what: 'How far away the nearest thing is, in millimetres.',
        when: 'Like Sensors › “distance”.',
        python: 'distance_sensor.distance()',
      },
      {
        type: 'mp_force_pressed',
        words: 'touch sensor is pressed',
        shape: 'question',
        what: 'True while the button is pushed in (3 newtons or more).',
        when: 'Like Conditions › “touch sensor F is pressed”.',
        python: 'touch_sensor.pressed()',
      },
      {
        type: 'mp_force_touched',
        words: 'touch sensor is touched',
        shape: 'question',
        what: 'True at the lightest touch.',
        when: 'To notice a touch that is too soft to count as pressed.',
        python: 'touch_sensor.touched()',
      },
      {
        type: 'mp_force_force',
        words: 'touch sensor force (N)',
        shape: 'value',
        what: 'How hard the button is pushed, in newtons.',
        when: 'Like Sensors › “force”.',
        python: 'touch_sensor.force()',
      },
    ],
  },
  {
    name: 'Advanced › Flow',
    id: 'advanced-flow',
    colour: C.flow,
    about: 'The Control and Conditions blocks again, with two more.',
    blocks: [
      {
        type: 'mp_wait',
        words: 'wait 1000 ms',
        shape: 'step',
        what: 'Does nothing for a number of milliseconds (1000 ms are 1 second).',
        when: 'Like Control › “wait 1 seconds”, for short waits.',
        python: 'wait(1000)',
      },
      {
        type: 'controls_flow_statements',
        words: 'break out of loop',
        shape: 'step',
        what: 'Leaves the loop it is in; the program goes on after the loop. Its other choice, “continue with next iteration”, skips to the next time round.',
        when: 'Inside a loop, to stop repeating early.',
        python: 'break',
      },
    ],
  },
  {
    name: 'Advanced › Data',
    id: 'advanced-data',
    colour: C.data,
    about: 'The Operators blocks again, and text.',
    blocks: [
      {
        type: 'text',
        words: '“ ”',
        shape: 'value',
        what: 'A piece of text you type.',
        when: 'For “print”, “write” or “create text with”.',
        python: "'…'",
      },
    ],
  },
];

/** Every entry, with its category. */
export function referenceEntries(): { category: ReferenceCategory; block: BlockReference }[] {
  return REFERENCE.flatMap((category) => category.blocks.map((block) => ({ category, block })));
}

/** The id of an entry on the page: `block-<type>`, numbered when one type has several entries. */
export function entryId(block: BlockReference): string {
  const same = referenceEntries().filter((entry) => entry.block.type === block.type);
  const index = same.findIndex((entry) => entry.block === block);
  return index <= 0 ? `block-${block.type}` : `block-${block.type}-${index + 1}`;
}
