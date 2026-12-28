/**
 * The simple blocks (docs/adr/0010-simple-blocks.md): blocks for children who are starting out,
 * in the spirit of the LEGO SPIKE app's word blocks but MatPilot's own. They choose devices by
 * port instead of by name, and set angles, steering, speeds, colours and pictures with pictures
 * instead of bare numbers (./fields/).
 *
 * The Python each block makes is in ./simple-generator.ts; the Pybricks names it uses are cited
 * in ./pybricks.ts. The detailed blocks in ./definitions.ts stay as they are.
 */
import type { BlockJson } from './definitions';
import { FIELD_TYPES } from './fields';
import {
  BACKWARD,
  CLOCKWISE,
  COUNTERCLOCKWISE,
  FORWARD,
  icon,
  swatch,
  type Picture,
} from './fields/images';
import { SMILE_MATRIX } from './fields/matrix-value';
import { SHADOW } from './names';
import {
  LIGHT_COLOR_OPTIONS,
  SENSOR_COLOR_OPTIONS,
  STALL_STRENGTH_DEFAULT,
  type Option,
} from './pybricks';
import {
  DEFAULT_LINE,
  LINE_EDGES,
  LINE_SEARCH_DEFAULT_MM,
  LINE_TARGETS,
  type LineEdge,
  type LineTarget,
} from '../robots/line-program';

/** Block style names; the colours live in ./theme.ts. */
export const SIMPLE_STYLE = {
  movement: 'mp_movement_blocks',
  motor: 'mp_motor_blocks',
  light: 'mp_light_blocks',
  sound: 'mp_sound_blocks',
  sensor: 'mp_sensor_blocks',
  flow: 'loop_blocks',
} as const;

/** Shadow blocks that hold one number field (named in ./names.ts, which needs no Blockly). */
export { SHADOW };

/** Notes for "play note", middle C up an octave; equal temperament, A = 440 Hz, rounded. */
export const NOTE_OPTIONS: readonly Option[] = [
  ['C (do)', '262'],
  ['D (re)', '294'],
  ['E (mi)', '330'],
  ['F (fa)', '349'],
  ['G (sol)', '392'],
  ['A (la)', '440'],
  ['B (ti)', '494'],
  ['high C (do)', '523'],
];

const MOVE_UNITS: readonly Option[] = [
  ['rotations', 'ROTATIONS'],
  ['mm', 'MM'],
  ['seconds', 'SECONDS'],
];

const MOTOR_UNITS: readonly Option[] = [
  ['rotations', 'ROTATIONS'],
  ['degrees', 'DEGREES'],
  ['seconds', 'SECONDS'],
];

const pictures = (name: string, options: readonly (readonly [Picture, string])[]) => ({
  type: 'field_dropdown',
  name,
  options: options.map(([picture, value]) => [picture, value]),
});

const dropdown = (name: string, options: readonly Option[]) => ({
  type: 'field_dropdown',
  name,
  options: options.map(([label, value]) => [label, value]),
});

const port = (kind: 'motor' | 'color' | 'distance' | 'force', value: string, name = 'PORT') => ({
  type: FIELD_TYPES.port,
  name,
  value,
  kind,
});

const number = (name: string) => ({ type: 'input_value', name, check: 'Number' });

const statement = (block: BlockJson): BlockJson => ({
  previousStatement: null,
  nextStatement: null,
  inputsInline: true,
  ...block,
});

const reporter = (block: BlockJson, check: 'Number' | 'Boolean' | 'Colour'): BlockJson => ({
  output: check,
  inputsInline: true,
  ...block,
});

const DIRECTION = pictures('DIRECTION', [
  [FORWARD, 'FORWARD'],
  [BACKWARD, 'BACKWARD'],
]);

/** ↻ and ↺, as pictures; also the direction of each motor ⊕ adds (./more-motors.ts). */
export const ROTATION_OPTIONS: readonly (readonly [Picture, string])[] = [
  [CLOCKWISE, 'CLOCKWISE'],
  [COUNTERCLOCKWISE, 'COUNTERCLOCKWISE'],
];

const ROTATION = pictures('DIRECTION', ROTATION_OPTIONS);

/** ⊕ and ⊖ on the motor blocks: more motors at the same time (./more-motors.ts). */
export const MORE_MOTORS_MUTATOR = 'mp_more_motors';

const LIGHT_SWATCHES = pictures(
  'COLOR',
  LIGHT_COLOR_OPTIONS.map(([label, value]) => [swatch(value, label), value] as const),
);

const SENSOR_SWATCHES = pictures(
  'COLOR',
  SENSOR_COLOR_OPTIONS.map(([label, value]) => [swatch(value, label), value] as const),
);

/** Where one of the 5 × 5 lights can be: column 1 (left) to 5, row 1 (top) to 5. */
const PLACES: readonly Option[] = ['1', '2', '3', '4', '5'].map((n) => [n, n] as const);

const LINE_TARGET_LABELS: Readonly<Record<LineTarget, string>> = {
  LINE: 'the line',
  RED: 'red',
  YELLOW: 'yellow',
  GREEN: 'green',
  BLUE: 'blue',
  WHITE: 'white',
};

/**
 * What "move … until … sees …" looks for (ADR 0021): the line, found by its reflection, or one of
 * the colours ColorSensor.color() reports by default (SENSOR_COLOR_OPTIONS, cited in ./pybricks.ts).
 */
export const LINE_TARGET_OPTIONS: readonly Option[] = LINE_TARGETS.map(
  (value) => [LINE_TARGET_LABELS[value], value] as const,
);

const LINE_EDGE_LABELS: Readonly<Record<LineEdge, string>> = { LEFT: 'left', RIGHT: 'right' };

/**
 * Which edge of the line "follow the line" follows, seen the way the robot drives (ADR 0021, D8):
 * on the left edge the line is on the sensor's right.
 */
export const LINE_EDGE_OPTIONS: readonly Option[] = LINE_EDGES.map(
  (value) => [LINE_EDGE_LABELS[value], value] as const,
);

/**
 * Which way "line up on the line" drives to the line (ADR 0021, 14c): forward first, the default.
 */
export const LINE_UP_DIRECTION_OPTIONS: readonly Option[] = [
  ['forward', 'FORWARD'],
  ['backward', 'BACKWARD'],
];

/**
 * Which way "square up on the wall" pushes (ADR 0021): backward first, the default, because robots
 * usually back into the wall.
 */
export const WALL_DIRECTION_OPTIONS: readonly Option[] = [
  ['backward', 'BACKWARD'],
  ['forward', 'FORWARD'],
];

export const SIMPLE_BLOCK_DEFINITIONS: readonly BlockJson[] = [
  // --- Shadows with a picture field ------------------------------------------
  reporter(
    {
      type: SHADOW.turn,
      message0: '%1',
      args0: [{ type: FIELD_TYPES.turn, name: 'ANGLE', value: 90 }],
      style: SIMPLE_STYLE.movement,
      tooltip: 'How far to turn. Tap to set it on a dial.',
    },
    'Number',
  ),
  reporter(
    {
      type: SHADOW.steering,
      message0: '%1',
      args0: [{ type: FIELD_TYPES.steering, name: 'STEERING', value: 30 }],
      style: SIMPLE_STYLE.movement,
      tooltip: 'Steering from -100 (spin left) to 100 (spin right). Tap to see the path.',
    },
    'Number',
  ),
  reporter(
    {
      type: SHADOW.percent,
      message0: '%1',
      args0: [{ type: FIELD_TYPES.throttle, name: 'PERCENT', value: 50 }],
      style: SIMPLE_STYLE.motor,
      tooltip: 'A percentage. Tap to set it with a lever.',
    },
    'Number',
  ),
  // A list, not a number to type: on a phone Blockly asks for a typed number in the browser's own
  // dialog, and the list shows which lights there are (ADR 0010, amendment of 2026-12-26).
  reporter(
    {
      type: SHADOW.place,
      message0: '%1',
      args0: [dropdown('PLACE', PLACES)],
      style: SIMPLE_STYLE.light,
      tooltip:
        '1 to 5: columns from the left, rows from the top. A variable or a sum can go here too.',
    },
    'Number',
  ),

  // --- Movement ----------------------------------------------------------------
  statement({
    type: 'mp_move_motors',
    message0: '%1 set movement motors %2',
    args0: [icon('movement'), { type: FIELD_TYPES.portPair, name: 'PORTS', value: 'AB' }],
    style: SIMPLE_STYLE.movement,
    tooltip:
      'Which ports the left and right wheel motors are plugged into. Without this block, left is A and right is B.',
  }),
  statement({
    type: 'mp_move_wheels',
    message0: '%1 set wheel size %2 mm, wheels %3 mm apart',
    args0: [
      icon('movement'),
      { type: 'field_number', name: 'WHEEL', value: 56, min: 10, max: 300, precision: 1 },
      { type: 'field_number', name: 'TRACK', value: 112, min: 10, max: 500, precision: 1 },
    ],
    style: SIMPLE_STYLE.movement,
    tooltip:
      'Measure your robot: the wheel from edge to edge, and the distance between the middles of the two wheels. Turns and millimetres are only right when these are.',
  }),
  statement({
    type: 'mp_move',
    message0: '%1 move %2 for %3 %4',
    args0: [icon('movement'), DIRECTION, number('AMOUNT'), dropdown('UNIT', MOVE_UNITS)],
    style: SIMPLE_STYLE.movement,
    tooltip: 'Drives straight, then stops. The program waits until the robot has stopped.',
  }),
  statement({
    type: 'mp_move_turn',
    message0: '%1 turn %2',
    args0: [icon('movement'), number('ANGLE')],
    style: SIMPLE_STYLE.movement,
    tooltip:
      'Turns on the spot by this angle: right is clockwise seen from above. The program waits until the turn is done.',
  }),
  // Finding the robot's place on the mat (ADR 0021). The Python is ../robots/line-program.ts.
  statement({
    type: 'mp_move_until',
    message0: '%1 move %2 until %3 %4 sees %5',
    args0: [
      icon('movement'),
      DIRECTION,
      icon('colour'),
      port('color', 'D'),
      dropdown('TARGET', LINE_TARGET_OPTIONS),
    ],
    style: SIMPLE_STYLE.movement,
    tooltip: `Drives straight until the colour sensor on this port is over the line, or over the colour you choose, then stops. The program waits until it has stopped. If the sensor finds nothing within ${LINE_SEARCH_DEFAULT_MM} mm, the robot stops and beeps.`,
  }),
  statement({
    type: 'mp_line_set',
    message0: '%1 set the line: on the line %2 %%, on the mat %3 %%',
    args0: [icon('movement'), number('ON_LINE'), number('ON_MAT')],
    style: SIMPLE_STYLE.movement,
    tooltip: `What the colour sensor reads on the line and on the mat beside it, in %: measure both with “reflection”. “move … until … sees the line” stops halfway between the two. Without this block it uses ${DEFAULT_LINE.onLine} % and ${DEFAULT_LINE.onMat} %: a black line on a white mat.`,
  }),
  // "follow the line" (ADR 0021, D8): one sensor on one edge of the line.
  statement({
    type: 'mp_follow_line',
    message0: '%1 follow the line with %2 %3 on its %4 edge for %5 mm',
    args0: [
      icon('movement'),
      icon('colour'),
      port('color', 'D'),
      dropdown('EDGE', LINE_EDGE_OPTIONS),
      number('MM'),
    ],
    style: SIMPLE_STYLE.movement,
    tooltip:
      'Follows one edge of the line with the colour sensor on this port for so many millimetres, then stops. On the left edge the line is on the sensor’s right. For straight and gently curving lines.',
  }),
  statement({
    type: 'mp_follow_line_until',
    message0: '%1 follow the line with %2 %3 on its %4 edge until %5 %6 sees the line',
    args0: [
      icon('movement'),
      icon('colour'),
      port('color', 'D'),
      dropdown('EDGE', LINE_EDGE_OPTIONS),
      icon('colour'),
      port('color', 'C', 'STOP_PORT'),
    ],
    style: SIMPLE_STYLE.movement,
    tooltip: `Follows one edge of the line with the first colour sensor until the second one sees a line, such as a line across the way, then stops. It needs two colour sensors. If the second finds no line within ${LINE_SEARCH_DEFAULT_MM} mm, the robot stops and beeps.`,
  }),
  // "follow the line between …" (ADR 0021, amendment of 2026-11-30): two colour sensors, one on
  // each side of the line, which the robot keeps in the middle. The Python is
  // ../robots/line-program.ts.
  statement({
    type: 'mp_follow_between',
    message0: '%1 follow the line between %2 %3 and %4 %5 for %6 mm',
    args0: [
      icon('movement'),
      icon('colour'),
      port('color', 'D', 'LEFT_PORT'),
      icon('colour'),
      port('color', 'C', 'RIGHT_PORT'),
      number('MM'),
    ],
    style: SIMPLE_STYLE.movement,
    tooltip:
      'Follows the line for so many millimetres with two colour sensors, one on each side of it, then stops. The robot keeps the line in the middle, between the sensors, so it drives straighter than following one edge. Put the sensors about one and a half times the line’s width apart, the left one on the robot’s left.',
  }),
  statement({
    type: 'mp_follow_between_until',
    message0: '%1 follow the line between %2 %3 and %4 %5 until both see a crossing line',
    args0: [
      icon('movement'),
      icon('colour'),
      port('color', 'D', 'LEFT_PORT'),
      icon('colour'),
      port('color', 'C', 'RIGHT_PORT'),
    ],
    style: SIMPLE_STYLE.movement,
    tooltip: `Follows the line with two colour sensors, one on each side of it, keeping the line in the middle, until both see a line together: a crossing or a junction. Then it stops, so drive through it before you follow on: following on into a junction where the lines split ahead takes one of the branches. Put the sensors about one and a half times the line’s width apart. If they find no crossing within ${LINE_SEARCH_DEFAULT_MM} mm, the robot stops and beeps.`,
  }),
  // "line up on the line" (ADR 0021, 14c): two colour sensors, one on each side; each wheel creeps
  // to the line under its own side's sensor. The Python is ../robots/line-program.ts.
  statement({
    type: 'mp_line_up',
    message0: '%1 line up on the line going %2 with %3 %4 on the left and %5 %6 on the right',
    args0: [
      icon('movement'),
      dropdown('DIRECTION', LINE_UP_DIRECTION_OPTIONS),
      icon('colour'),
      port('color', 'D', 'LEFT_PORT'),
      icon('colour'),
      port('color', 'C', 'RIGHT_PORT'),
    ],
    style: SIMPLE_STYLE.movement,
    tooltip: `Drive close to the line first. Each wheel creeps to the line under the colour sensor on its own side, and back if it goes over, so the robot ends square to the line. It needs two colour sensors, the left one on the robot’s left. If they find no line within ${LINE_SEARCH_DEFAULT_MM} mm, the robot stops and beeps.`,
  }),
  // "square up on the wall" (ADR 0021, D6): both wheels push for a time. The Python is
  // ../robots/wall-program.ts.
  statement({
    type: 'mp_square_wall',
    message0: '%1 square up on the wall going %2 for %3 seconds',
    args0: [icon('movement'), dropdown('DIRECTION', WALL_DIRECTION_OPTIONS), number('SECONDS')],
    style: SIMPLE_STYLE.movement,
    tooltip:
      'Drive close to the wall first: this block does not drive there. Both wheels push towards the wall for this many seconds, so the robot lies flat against it, then it stops. Afterwards the robot counts its distance and its turns from here.',
  }),
  statement({
    type: 'mp_move_start',
    message0: '%1 start moving %2',
    args0: [icon('movement'), DIRECTION],
    style: SIMPLE_STYLE.movement,
    tooltip: 'Starts driving straight and keeps going while the next blocks run.',
  }),
  statement({
    type: 'mp_move_start_steering',
    message0: '%1 start moving, steering %2',
    args0: [icon('movement'), number('STEERING')],
    style: SIMPLE_STYLE.movement,
    tooltip:
      'Starts driving in a curve and keeps going while the next blocks run. 0 is straight, 50 stops the inner wheel, 100 spins on the spot.',
  }),
  statement({
    type: 'mp_move_stop',
    message0: '%1 stop moving',
    args0: [icon('movement')],
    style: SIMPLE_STYLE.movement,
    tooltip: 'Stops the robot.',
  }),
  // ADR 0020: DriveBase.stalled() (cited in ./pybricks.ts).
  reporter(
    {
      type: 'mp_move_stalled',
      message0: '%1 the robot is stuck',
      args0: [icon('movement')],
      style: SIMPLE_STYLE.movement,
      tooltip:
        'True when the robot is told to drive but something stops it, such as a wall: it moves slower than 20 degrees of its wheels a second for 0.2 seconds.',
    },
    'Boolean',
  ),
  // The drive base's own default is 40 % of its top speed (cited in ./pybricks.ts).
  statement({
    type: 'mp_move_speed',
    message0: '%1 set movement speed to %2',
    args0: [icon('movement'), number('SPEED')],
    style: SIMPLE_STYLE.movement,
    tooltip:
      'How fast the robot drives and turns, as a share of its top speed (at least 5 %). Until this block runs, it drives at 40 %.',
  }),

  // --- Motors ------------------------------------------------------------------
  statement({
    type: 'mp_motor_run_for',
    message0: '%1 motor %2 run %3 for %4 %5',
    args0: [
      icon('motor'),
      port('motor', 'A'),
      ROTATION,
      number('AMOUNT'),
      dropdown('UNIT', MOTOR_UNITS),
    ],
    style: SIMPLE_STYLE.motor,
    mutator: MORE_MOTORS_MUTATOR,
    tooltip:
      'Turns the motor, then stops it. The program waits until it is done. ⊕ adds a motor, with its own port and direction: they all turn at the same time, and the program waits for every one.',
  }),
  statement({
    type: 'mp_motor_start',
    message0: '%1 motor %2 start %3',
    args0: [icon('motor'), port('motor', 'A'), ROTATION],
    style: SIMPLE_STYLE.motor,
    mutator: MORE_MOTORS_MUTATOR,
    tooltip:
      'Starts the motor and keeps it turning while the next blocks run. ⊕ adds a motor, with its own port and direction, that starts at the same time.',
  }),
  statement({
    type: 'mp_motor_stop_simple',
    message0: '%1 motor %2 stop',
    args0: [icon('motor'), port('motor', 'A')],
    style: SIMPLE_STYLE.motor,
    mutator: MORE_MOTORS_MUTATOR,
    tooltip: 'Stops the motor. ⊕ adds a motor that stops at the same time.',
  }),
  statement({
    type: 'mp_motor_set_speed',
    message0: '%1 set motor %2 speed to %3',
    args0: [icon('motor'), port('motor', 'A'), number('SPEED')],
    style: SIMPLE_STYLE.motor,
    tooltip:
      'How fast this motor turns from now on, as a share of its top speed. Until this block runs, it turns at 50 %.',
  }),
  reporter(
    {
      type: 'mp_motor_position',
      message0: '%1 motor %2 position (°)',
      args0: [icon('motor'), port('motor', 'A')],
      style: SIMPLE_STYLE.motor,
      tooltip: 'How far the motor has turned, in degrees.',
    },
    'Number',
  ),
  statement({
    type: 'mp_motor_reset_position',
    message0: '%1 set motor %2 position to 0',
    args0: [icon('motor'), port('motor', 'A')],
    style: SIMPLE_STYLE.motor,
    tooltip: 'Counts the position from here.',
  }),
  // To a position (added 2026-12-03): the same number is always the same place, whichever way
  // the motor has to turn, so an arm or a claw comes back to where it was. The Python and its
  // citation: ./simple-generator.ts, ./pybricks.ts.
  statement({
    type: 'mp_motor_run_to',
    message0: '%1 motor %2 go to position %3 °',
    args0: [icon('motor'), port('motor', 'A'), number('ANGLE')],
    style: SIMPLE_STYLE.motor,
    tooltip:
      'Turns the motor to this position, in degrees from where its position was set to 0, whichever way it has to turn, then holds it there. The program waits until it is there. The same number always means the same place: good for an arm or a claw.',
  }),
  // Until it stalls (ADR 0020): one motor only, as run_until_stalled() waits. The Python and its
  // citations: ./simple-generator.ts, ./pybricks.ts.
  statement({
    type: 'mp_motor_run_until_stalled',
    message0: '%1 motor %2 run %3 until it stalls, strength %4 %%',
    args0: [
      icon('motor'),
      port('motor', 'A'),
      ROTATION,
      {
        type: 'field_number',
        name: 'STRENGTH',
        value: STALL_STRENGTH_DEFAULT,
        min: 1,
        max: 100,
        precision: 1,
      },
    ],
    style: SIMPLE_STYLE.motor,
    tooltip:
      'Turns the motor until something stops it, such as a claw closed on an object or an arm at its end, then holds it there. The program waits until then. Strength is how hard it may push, from 1 to 100 %: less is gentler.',
  }),
  reporter(
    {
      type: 'mp_motor_stalled',
      message0: '%1 motor %2 is stalled',
      args0: [icon('motor'), port('motor', 'A')],
      style: SIMPLE_STYLE.motor,
      tooltip: 'True when the motor is told to turn but something stops it.',
    },
    'Boolean',
  ),

  // --- Light -------------------------------------------------------------------
  statement({
    type: 'mp_light_show_for',
    message0: '%1 show %2 for %3 seconds',
    args0: [
      icon('light'),
      { type: FIELD_TYPES.matrix, name: 'PICTURE', value: SMILE_MATRIX },
      number('SECONDS'),
    ],
    style: SIMPLE_STYLE.light,
    tooltip: 'Shows the picture on the hub’s lights, waits, then turns the lights off.',
  }),
  statement({
    type: 'mp_light_show',
    message0: '%1 show %2',
    args0: [icon('light'), { type: FIELD_TYPES.matrix, name: 'PICTURE', value: SMILE_MATRIX }],
    style: SIMPLE_STYLE.light,
    tooltip: 'Shows the picture on the hub’s lights. Tap the picture to draw your own.',
  }),
  statement({
    type: 'mp_light_write',
    message0: '%1 write %2',
    args0: [icon('light'), { type: 'input_value', name: 'TEXT' }],
    style: SIMPLE_STYLE.light,
    tooltip:
      'Shows the text on the hub’s lights, one letter at a time. The program waits until the last letter has shown.',
  }),
  statement({
    type: 'mp_light_off',
    message0: '%1 turn off the lights',
    args0: [icon('light')],
    style: SIMPLE_STYLE.light,
    tooltip: 'Turns the hub’s 5×5 lights off.',
  }),
  statement({
    type: 'mp_light_pixel',
    message0: '%1 light column %2 row %3 at %4',
    args0: [icon('light'), number('COLUMN'), number('ROW'), number('BRIGHTNESS')],
    style: SIMPLE_STYLE.light,
    tooltip:
      'Lights one light. Column 1 is on the left, row 1 at the top. Outside 1 to 5, nothing lights.',
  }),
  statement({
    type: 'mp_light_button',
    message0: '%1 set button light to %2',
    args0: [icon('light'), LIGHT_SWATCHES],
    style: SIMPLE_STYLE.light,
    tooltip: 'Lights the hub’s centre button in this colour.',
  }),
  statement({
    type: 'mp_light_button_off',
    message0: '%1 turn off the button light',
    args0: [icon('light')],
    style: SIMPLE_STYLE.light,
    tooltip: 'Turns the centre button’s light off.',
  }),

  // --- Sound -------------------------------------------------------------------
  statement({
    type: 'mp_sound_note',
    message0: '%1 play note %2 for %3 seconds',
    args0: [icon('sound'), dropdown('NOTE', NOTE_OPTIONS), number('SECONDS')],
    style: SIMPLE_STYLE.sound,
    tooltip: 'Plays a note on the hub. The program waits until it ends.',
  }),
  statement({
    type: 'mp_sound_beep',
    message0: '%1 beep',
    args0: [icon('sound')],
    style: SIMPLE_STYLE.sound,
    tooltip: 'A short beep.',
  }),
  statement({
    type: 'mp_sound_volume',
    message0: '%1 set volume to %2',
    args0: [icon('sound'), number('VOLUME')],
    style: SIMPLE_STYLE.sound,
    tooltip: 'How loud the hub plays, from 0 to 100 %.',
  }),

  // --- Control -----------------------------------------------------------------
  statement({
    type: 'mp_wait_seconds',
    message0: 'wait %1 seconds',
    args0: [number('SECONDS')],
    style: SIMPLE_STYLE.flow,
    tooltip: 'Pauses the program. 0.5 is half a second.',
  }),

  // --- Sensors -----------------------------------------------------------------
  reporter(
    {
      type: 'mp_sensor_color_is',
      message0: '%1 colour sensor %2 sees %3',
      args0: [icon('colour'), port('color', 'D'), SENSOR_SWATCHES],
      style: SIMPLE_STYLE.sensor,
      tooltip: 'True when the colour sensor sees this colour.',
    },
    'Boolean',
  ),
  reporter(
    {
      type: 'mp_sensor_color',
      message0: '%1 colour sensor %2 colour',
      args0: [icon('colour'), port('color', 'D')],
      style: SIMPLE_STYLE.sensor,
      tooltip:
        'The colour the sensor sees: red, yellow, green, blue, white or no colour. Put it in “switch on”, or compare it with a colour.',
    },
    'Colour',
  ),
  {
    type: 'mp_color',
    message0: '%1',
    args0: [SENSOR_SWATCHES],
    output: 'Colour',
    style: SIMPLE_STYLE.sensor,
    tooltip: 'A colour the colour sensor knows. Tap it to choose another.',
  },
  reporter(
    {
      type: 'mp_sensor_reflection',
      message0: '%1 colour sensor %2 reflection (%%)',
      args0: [icon('colour'), port('color', 'D')],
      style: SIMPLE_STYLE.sensor,
      tooltip: 'How much light the surface reflects: 0 is black, 100 is bright white.',
    },
    'Number',
  ),
  reporter(
    {
      type: 'mp_sensor_distance',
      message0: '%1 distance sensor %2 distance (mm)',
      args0: [icon('distance'), port('distance', 'E')],
      style: SIMPLE_STYLE.sensor,
      tooltip: 'Distance to the nearest thing in millimetres; 2000 when nothing is in range.',
    },
    'Number',
  ),
  reporter(
    {
      type: 'mp_sensor_closer',
      message0: '%1 distance sensor %2 is closer than %3 mm',
      args0: [icon('distance'), port('distance', 'E'), number('DISTANCE')],
      style: SIMPLE_STYLE.sensor,
      tooltip: 'True when something is closer than this many millimetres.',
    },
    'Boolean',
  ),
  reporter(
    {
      type: 'mp_sensor_pressed',
      message0: '%1 touch sensor %2 is pressed',
      args0: [icon('touch'), port('force', 'F')],
      style: SIMPLE_STYLE.sensor,
      tooltip: 'True while the button is pressed.',
    },
    'Boolean',
  ),
  reporter(
    {
      type: 'mp_sensor_force',
      message0: '%1 touch sensor %2 force (N)',
      args0: [icon('touch'), port('force', 'F')],
      style: SIMPLE_STYLE.sensor,
      tooltip: 'How hard the button is pressed, in newtons.',
    },
    'Number',
  ),
];

export const SIMPLE_BLOCK_TYPES: readonly string[] = SIMPLE_BLOCK_DEFINITIONS.map(
  (block) => block.type,
);
