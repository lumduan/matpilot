/**
 * The simple blocks (ADR 0010) as Learn levels give them (ADR 0022): with the numbers and ports a
 * level starts from, for its toolbox, its starting program and its solution. Every block here is
 * one the Blocks page has; a program made in a level opens there unchanged.
 */
// The block types come from ../blocks/names.ts, not from the modules that define the blocks:
// those import Blockly, and the Learn map and the Mats page read this module (the 2026-12-14
// review, P2; src/app/page-imports.test.ts).
import {
  LIST_BLOCKS,
  LIST_VARIABLE_TYPE,
  MESSAGE_BLOCKS,
  NAV_BLOCKS,
  SHADOW,
  TASKS_BLOCK,
  WHEN_BLOCK,
} from '../blocks/names';
import type { FlyoutItem } from '../blocks/toolbox';
import { chain, variableId, type BlockState } from './program';

const num = (value: number) => ({ shadow: { type: 'math_number', fields: { NUM: value } } });

/** "move forward for … mm" (or backward). */
export const move = (mm: number, direction: 'FORWARD' | 'BACKWARD' = 'FORWARD'): BlockState => ({
  type: 'mp_move',
  fields: { DIRECTION: direction, UNIT: 'MM' },
  inputs: { AMOUNT: num(mm) },
});

/** "turn …": positive turns right (clockwise), as Pybricks turns. */
export const turn = (degrees: number): BlockState => ({
  type: 'mp_move_turn',
  inputs: { ANGLE: { shadow: { type: SHADOW.turn, fields: { ANGLE: degrees } } } },
});

/** "repeat … times", with blocks inside. */
export const repeat = (times: number, body: readonly BlockState[] = []): BlockState => {
  const inside = chain(body);
  return {
    type: 'controls_repeat_ext',
    inputs: { TIMES: num(times), ...(inside ? { DO: { block: inside } } : {}) },
  };
};

/** "wait … seconds". */
export const wait = (seconds: number): BlockState => ({
  type: 'mp_wait_seconds',
  inputs: { SECONDS: num(seconds) },
});

/** A block for the toolbox. */
export const offer = (block: BlockState): FlyoutItem => ({ kind: 'block', ...block });

/** A line of words in the toolbox, above the blocks it is about. */
export const note = (text: string): FlyoutItem => ({ kind: 'label', text });

/** "move forward until the colour sensor on … sees …" (ADR 0021): a colour, or the line. */
export const moveUntil = (
  target: 'LINE' | 'RED' | 'YELLOW' | 'GREEN' | 'BLUE' | 'WHITE',
  port = 'D',
  direction: 'FORWARD' | 'BACKWARD' = 'FORWARD',
): BlockState => ({
  type: 'mp_move_until',
  fields: { DIRECTION: direction, PORT: port, TARGET: target },
});

/** "colour sensor … sees …?": true or false. */
export const colourIs = (colour: string, port = 'D'): BlockState => ({
  type: 'mp_sensor_color_is',
  fields: { PORT: port, COLOR: colour },
});

/** "if … do … else …", with blocks inside (none to start from in a toolbox). */
export const ifElse = (
  condition?: BlockState,
  then: readonly BlockState[] = [],
  otherwise: readonly BlockState[] = [],
): BlockState => {
  const yes = chain(then);
  const no = chain(otherwise);
  return {
    type: 'controls_if',
    extraState: { hasElse: true },
    inputs: {
      ...(condition ? { IF0: { block: condition } } : {}),
      ...(yes ? { DO0: { block: yes } } : {}),
      ...(no ? { ELSE: { block: no } } : {}),
    },
  };
};

/** "if … do …", with nothing to do otherwise. */
export const ifDo = (condition?: BlockState, then: readonly BlockState[] = []): BlockState => {
  const yes = chain(then);
  return {
    type: 'controls_if',
    ...(condition || yes
      ? {
          inputs: {
            ...(condition ? { IF0: { block: condition } } : {}),
            ...(yes ? { DO0: { block: yes } } : {}),
          },
        }
      : {}),
  };
};

/** "timer (ms)": how long the program has run, in thousandths of a second. */
export const timer = (): BlockState => ({ type: 'mp_timer' });

/** "repeat until …", with blocks inside. */
export const repeatUntil = (
  condition?: BlockState,
  body: readonly BlockState[] = [],
): BlockState => {
  const inside = chain(body);
  return {
    type: 'controls_whileUntil',
    fields: { MODE: 'UNTIL' },
    inputs: {
      ...(condition ? { BOOL: { block: condition } } : {}),
      ...(inside ? { DO: { block: inside } } : {}),
    },
  };
};

/** "follow the line between … and … until both see a crossing line" (ADR 0021). */
export const followBetweenUntil = (left = 'D', right = 'C'): BlockState => ({
  type: 'mp_follow_between_until',
  fields: { LEFT_PORT: left, RIGHT_PORT: right },
});

/** "follow the line with … on its … edge for … mm" (ADR 0021). */
export const followLine = (
  mm: number,
  port = 'C',
  edge: 'LEFT' | 'RIGHT' = 'LEFT',
): BlockState => ({
  type: 'mp_follow_line',
  fields: { PORT: port, EDGE: edge },
  inputs: { MM: num(mm) },
});

/** "line up on the line going … with … on the left and … on the right" (ADR 0021). */
export const lineUp = (direction: 'FORWARD' | 'BACKWARD' = 'FORWARD'): BlockState => ({
  type: 'mp_line_up',
  fields: { DIRECTION: direction, LEFT_PORT: 'D', RIGHT_PORT: 'C' },
});

/** A block of your own, "define … ", with blocks inside: its id lets calls find it. */
export const define = (name: string, body: readonly BlockState[] = []): BlockState => {
  const inside = chain(body);
  return {
    type: 'mp_func_define',
    id: `define-${name}`,
    fields: { NAME: name },
    ...(inside ? { inputs: { DO: { block: inside } } } : {}),
  };
};

/** A call of a block of your own, made with `define`. */
export const call = (name: string): BlockState => ({
  type: 'mp_func_call',
  fields: { FUNC: `define-${name}` },
  extraState: { name, inputs: [] },
});

/**
 * A block of your own with inputs, "define … (a, b)", with blocks inside. Each input's id is its
 * name, so its value block (`inputValue`) and the calls (`callWith`) find it.
 */
export const defineWith = (
  name: string,
  inputs: readonly string[],
  body: readonly BlockState[] = [],
): BlockState => {
  const inside = chain(body);
  return {
    type: 'mp_func_define',
    id: `define-${name}`,
    fields: {
      NAME: name,
      ...Object.fromEntries(inputs.map((input) => [`INPUT_${input}`, input])),
    },
    extraState: { inputs: inputs.map((input) => ({ id: input, name: input })) },
    ...(inside ? { inputs: { DO: { block: inside } } } : {}),
  };
};

/** A use of a block of your own with inputs: a number (or a block) for each, in their order. */
export const callWith = (
  name: string,
  inputs: readonly string[],
  values: readonly (number | BlockState)[] = [],
): BlockState => ({
  type: 'mp_func_call',
  fields: { FUNC: `define-${name}` },
  extraState: { name, inputs: inputs.map((input) => ({ id: input, name: input })) },
  inputs: Object.fromEntries(
    inputs.map((input, index) => {
      const value = values[index] ?? 0;
      return [`ARG_${input}`, typeof value === 'number' ? num(value) : { ...num(0), block: value }];
    }),
  ),
});

/** An input's value, used inside its own "define" block. */
export const inputValue = (name: string): BlockState => ({
  type: 'mp_func_input',
  extraState: { input: name, name },
});

/** "turn (a value)": the angle from another block (an input, a variable). */
export const turnBy = (amount: BlockState): BlockState => ({
  type: 'mp_move_turn',
  inputs: { ANGLE: { shadow: { type: SHADOW.turn, fields: { ANGLE: 90 } }, block: amount } },
});

/** "start moving forward" (or backward): drives on while the next blocks run. */
export const startMoving = (direction: 'FORWARD' | 'BACKWARD' = 'FORWARD'): BlockState => ({
  type: 'mp_move_start',
  fields: { DIRECTION: direction },
});

/**
 * "set movement speed to … %": a share of the robot's top speed (40 % until it runs). The share is
 * a number, or a block that works it out (project 2: the speed by the gap, ADR 0033).
 */
export const setSpeed = (percent: number | BlockState): BlockState => ({
  type: 'mp_move_speed',
  // The percentage lever, as the Blocks page's toolbox gives it: it reads "100 %".
  inputs: {
    SPEED:
      typeof percent === 'number'
        ? { shadow: { type: SHADOW.percent, fields: { PERCENT: percent } } }
        : { shadow: { type: SHADOW.percent, fields: { PERCENT: 50 } }, block: percent },
  },
});

/** "stop moving". */
export const stopMoving = (): BlockState => ({ type: 'mp_move_stop' });

/** "wait until …": nothing until the question is true. */
export const waitUntil = (condition?: BlockState): BlockState => ({
  type: 'mp_wait_until',
  ...(condition ? { inputs: { CONDITION: { block: condition } } } : {}),
});

/** "distance sensor … is closer than … mm" (unit 12's parking sensor is on port F). */
export const closerThan = (mm: number, port = 'F'): BlockState => ({
  type: 'mp_sensor_closer',
  fields: { PORT: port },
  inputs: { DISTANCE: num(mm) },
});

/** "touch sensor … is pressed" (project 6's bumper is on port F). */
export const pressed = (port = 'F'): BlockState => ({
  type: 'mp_sensor_pressed',
  fields: { PORT: port },
});

/** "the robot is stuck": told to drive, but something stops it. */
export const stuck = (): BlockState => ({ type: 'mp_move_stalled' });

/** "… or …": either question is true. */
export const either = (a?: BlockState, b?: BlockState): BlockState => ({
  type: 'logic_operation',
  fields: { OP: 'OR' },
  ...(a || b
    ? { inputs: { ...(a ? { A: { block: a } } : {}), ...(b ? { B: { block: b } } : {}) } }
    : {}),
});

/** "random integer from … to …": a dice, new each time it is asked. */
export const randomFrom = (from: number, to: number): BlockState => ({
  type: 'math_random_int',
  inputs: { FROM: num(from), TO: num(to) },
});

/** "distance sensor … distance (mm)": how far the nearest thing ahead of it is (project 2). */
export const distance = (port = 'F'): BlockState => ({
  type: 'mp_sensor_distance',
  fields: { PORT: port },
});

/**
 * A variable block's field: its id and its name. A Learn level's toolbox is drawn before the
 * program's variables are loaded (`src/lib/blocks/editor.ts`), so a block that named its variable
 * by id alone got a name Blockly made up ("i"), and a second variable the same made-up name:
 * Blockly then refused it and the level did not open (11-10, 2026-12-12).
 */
const varField = (name: string) => ({ id: variableId(name), name });

/** "set … to …". */
export const setVariable = (name: string, value?: BlockState): BlockState => ({
  type: 'variables_set',
  fields: { VAR: varField(name) },
  ...(value ? { inputs: { VALUE: { block: value } } } : {}),
});

/** A variable's value. */
export const variable = (name: string): BlockState => ({
  type: 'variables_get',
  fields: { VAR: varField(name) },
});

/** "change … by …". */
export const changeVariable = (name: string, by: number): BlockState => ({
  type: 'math_change',
  fields: { VAR: varField(name) },
  inputs: { DELTA: num(by) },
});

/** "colour sensor … colour": the colour it sees now. */
export const colourSeen = (port = 'D'): BlockState => ({
  type: 'mp_sensor_color',
  fields: { PORT: port },
});

/** A colour, to compare with. */
export const colour = (name: string): BlockState => ({ type: 'mp_color', fields: { COLOR: name } });

/** "… = …" and the other comparisons. */
export const compare = (a?: BlockState, b?: BlockState, op = 'EQ'): BlockState => ({
  type: 'logic_compare',
  fields: { OP: op },
  inputs: { ...(a ? { A: { block: a } } : {}), ...(b ? { B: { block: b } } : {}) },
});

/** "move forward for (a value) mm", the distance from another block (a variable). */
export const moveBy = (amount: BlockState): BlockState => ({
  type: 'mp_move',
  fields: { DIRECTION: 'FORWARD', UNIT: 'MM' },
  inputs: { AMOUNT: { ...num(100), block: amount } },
});

/** The claw (motor E): close it until it stops on what it holds. */
export const closeClaw = (port = 'E'): BlockState => ({
  type: 'mp_motor_run_until_stalled',
  fields: { PORT: port, DIRECTION: 'COUNTERCLOCKWISE', STRENGTH: 40 },
});

/** The claw (motor E): open it by turning it `degrees` back. */
export const openClaw = (degrees = 40, port = 'E'): BlockState => ({
  type: 'mp_motor_run_for',
  fields: { PORT: port, DIRECTION: 'CLOCKWISE', UNIT: 'DEGREES' },
  inputs: { AMOUNT: num(degrees) },
});

/** "set … to (a number)". */
export const setNumber = (name: string, value: number): BlockState => ({
  type: 'variables_set',
  fields: { VAR: varField(name) },
  inputs: { VALUE: num(value) },
});

/** "square up on the wall going … for … seconds" (ADR 0021): push against a wall to straighten. */
export const squareWall = (
  seconds = 1,
  direction: 'FORWARD' | 'BACKWARD' = 'BACKWARD',
): BlockState => ({
  type: 'mp_square_wall',
  fields: { DIRECTION: direction },
  inputs: { SECONDS: num(seconds) },
});

/** A number, as a block of its own (to compare with). */
export const number = (value: number): BlockState => ({
  type: 'math_number',
  fields: { NUM: value },
});

/** "repeat forever": the blocks inside, again and again, until the program is stopped. */
export const forever = (body: readonly BlockState[] = []): BlockState => {
  const inside = chain(body);
  return { type: 'mp_forever', ...(inside ? { inputs: { DO: { block: inside } } } : {}) };
};

/** "drive with the controller: …" (ADR 0012): one stick, two sticks (tank), or racing. */
export const controllerDrive = (
  style: 'ONE_STICK' | 'TANK' | 'RACING' = 'ONE_STICK',
): BlockState => ({
  type: 'mp_ctrl_drive',
  fields: { STYLE: style },
});

/** "… runs motors …" (ADR 0012): a button pair, stick or trigger runs the motors, e.g. `E-`. */
export const controllerMotor = (source = 'A_B', motors = 'E-'): BlockState => ({
  type: 'mp_ctrl_motor',
  fields: { SOURCE: source, MOTORS: motors },
});

/** "motor … go to position … °": the claw back to a place, the same every time. */
export const clawTo = (angle = 0, port = 'E'): BlockState => ({
  type: 'mp_motor_run_to',
  fields: { PORT: port },
  inputs: { ANGLE: num(angle) },
});

/** "set motor … position to 0": where the claw is now counts as 0. */
export const clawZero = (port = 'E'): BlockState => ({
  type: 'mp_motor_reset_position',
  fields: { PORT: port },
});

/** "move forward for … seconds" (or backward): drives for a time, at the movement speed. */
export const moveFor = (
  seconds: number,
  direction: 'FORWARD' | 'BACKWARD' = 'FORWARD',
): BlockState => ({
  type: 'mp_move',
  fields: { DIRECTION: direction, UNIT: 'SECONDS' },
  inputs: { AMOUNT: num(seconds) },
});

/**
 * "at the same time, …" (ADR 0025): each place's blocks run at the same time; "wait for all"
 * goes on when every place is done, "until the first one finishes" when one is (the others stop).
 */
export const atOnce = (
  places: readonly (readonly BlockState[])[] = [[], []],
  mode: 'ALL' | 'RACE' = 'ALL',
): BlockState => {
  const inputs: Record<string, { block: BlockState }> = {};
  for (const [index, blocks] of places.entries()) {
    const inside = chain(blocks);
    if (inside) inputs[`DO${index}`] = { block: inside };
  }
  return {
    type: TASKS_BLOCK,
    fields: { MODE: mode },
    extraState: { parts: places.length },
    ...(Object.keys(inputs).length > 0 ? { inputs } : {}),
  };
};

/** "set button light to …": the hub's centre button lights in this colour. */
export const lightOn = (colour = 'GREEN'): BlockState => ({
  type: 'mp_light_button',
  fields: { COLOR: colour },
});

/** "turn off button light". */
export const lightOff = (): BlockState => ({ type: 'mp_light_button_off' });

/** "set motor … speed to … %": how fast that motor turns from now on. */
export const motorSpeed = (percent: number, port = 'E'): BlockState => ({
  type: 'mp_motor_set_speed',
  fields: { PORT: port },
  inputs: { SPEED: { shadow: { type: SHADOW.percent, fields: { PERCENT: percent } } } },
});

/** "play note … for … seconds": the hub plays a note (middle C unless given). */
export const playNote = (seconds: number, hz = '262'): BlockState => ({
  type: 'mp_sound_note',
  fields: { NOTE: hz },
  inputs: { SECONDS: num(seconds) },
});

/** "send message …" (ADR 0026): a word to the other robot, sent until the next one. */
export const sendMessage = (word = 'go'): BlockState => ({
  type: MESSAGE_BLOCKS.send,
  inputs: { MESSAGE: { shadow: { type: 'text', fields: { TEXT: word } } } },
});

/** "wait until message …" (ADR 0026): waits until the other robot sends this word. */
export const waitMessage = (word = 'go'): BlockState => ({
  type: MESSAGE_BLOCKS.wait,
  inputs: { MESSAGE: { shadow: { type: 'text', fields: { TEXT: word } } } },
});

/** "last message" (ADR 0026): what the other robot is sending now, or None. */
export const lastMessage = (): BlockState => ({ type: MESSAGE_BLOCKS.last });

/** A word, as a block of its own (to compare with). */
export const word = (text: string): BlockState => ({ type: 'text', fields: { TEXT: text } });

/**
 * "when …" (ADR 0025, D1 C): a stack of its own beside the program. Each time the question
 * becomes true, the blocks under it run. A level gives it among its `defines`.
 */
export const when = (
  condition?: BlockState,
  blocks: readonly BlockState[] = [],
  at?: { readonly x: number; readonly y: number },
): BlockState => {
  const next = chain(blocks);
  return {
    type: WHEN_BLOCK,
    ...(at ?? {}),
    ...(condition ? { inputs: { CONDITION: { block: condition } } } : {}),
    ...(next ? { next: { block: next } } : {}),
  };
};

/** "stop the program": everything ends, and every motor stops. */
export const stopProgram = (): BlockState => ({ type: 'mp_stop_program' });

// --- Lists (ADR 0041) --------------------------------------------------------------------------

/**
 * A list block's field, as `varField`: the list's id, name and type, so the block makes the list
 * where there is none yet. Its id is not a variable's, which may have the same name.
 */
const listField = (name: string) => ({ id: `list-${name}`, name, type: LIST_VARIABLE_TYPE });

const VALUE = (value: number | BlockState) =>
  typeof value === 'number' ? num(value) : { block: value };

/** "add … to [list]". */
export const addToList = (list: string, value: number | BlockState): BlockState => ({
  type: LIST_BLOCKS.add,
  fields: { LIST: listField(list) },
  inputs: { VALUE: VALUE(value) },
});

/** "for each [item] in [list]". */
export const forEachIn = (
  list: string,
  item: string,
  body: readonly BlockState[] = [],
): BlockState => {
  const first = chain(body);
  return {
    type: LIST_BLOCKS.each,
    fields: { ITEM: varField(item), LIST: listField(list) },
    ...(first ? { inputs: { DO: { block: first } } } : {}),
  };
};

/** "item … of [list]": the first is 1. */
export const itemOf = (list: string, place: number | BlockState): BlockState => ({
  type: LIST_BLOCKS.item,
  fields: { LIST: listField(list) },
  inputs: { PLACE: VALUE(place) },
});

/** "how many in [list]". */
export const howManyIn = (list: string): BlockState => ({
  type: LIST_BLOCKS.count,
  fields: { LIST: listField(list) },
});

/** "take out the first (or last) of [list]". */
export const takeOut = (list: string, end: 'FIRST' | 'LAST'): BlockState => ({
  type: LIST_BLOCKS.take,
  fields: { END: end, LIST: listField(list) },
});

/** "set item … of [list] to …". */
export const setItemOf = (
  list: string,
  place: number | BlockState,
  value: number | BlockState,
): BlockState => ({
  type: LIST_BLOCKS.set,
  fields: { LIST: listField(list) },
  inputs: { PLACE: VALUE(place), VALUE: VALUE(value) },
});

/** "clear [list]". */
export const clearList = (list: string): BlockState => ({
  type: LIST_BLOCKS.clear,
  fields: { LIST: listField(list) },
});

// --- Where am I (ADR 0027, unit 17) -----------------------------------------------------------

/** "keep track of where I am: start at x … y … facing …". */
export const navStart = (x: number, y: number, facing: number): BlockState => ({
  type: NAV_BLOCKS.start,
  inputs: { X: num(x), Y: num(y), FACING: num(facing) },
});

/** "a line at x = … mm" (or y). */
export const navLine = (axis: 'X' | 'Y', at: number): BlockState => ({
  type: NAV_BLOCKS.line,
  fields: { AXIS: axis },
  inputs: { AT: num(at) },
});

/** "drive to x … y …". */
export const driveTo = (x: number, y: number): BlockState => ({
  type: NAV_BLOCKS.driveTo,
  inputs: { X: num(x), Y: num(y) },
});

/** "turn to face …°". */
export const faceTo = (facing: number): BlockState => ({
  type: NAV_BLOCKS.face,
  inputs: { FACING: num(facing) },
});

/** "where I am: x / y / facing". */
export const whereAmI = (what: 'X' | 'Y' | 'FACING' = 'X'): BlockState => ({
  type: NAV_BLOCKS.where,
  fields: { WHAT: what },
});

// --- Projects (ADR 0033): steering by how far off ---------------------------------------------

/** "colour sensor … reflection (%)": how much light comes back, 0 (black) to 100 (white). */
export const reflection = (port = 'D'): BlockState => ({
  type: 'mp_sensor_reflection',
  fields: { PORT: port },
});

/** A number's place in a block: a number typed in, or a block put over it. */
const valueOf = (value: number | BlockState) =>
  typeof value === 'number' ? num(value) : { ...num(0), block: value };

/**
 * "start moving, steering …": drives on in a curve while the next blocks run; −100 spins left,
 * 0 is straight, 100 spins right. The steering is a number, or a block that works it out.
 */
export const startSteering = (amount: number | BlockState): BlockState => ({
  type: 'mp_move_start_steering',
  inputs: {
    STEERING:
      typeof amount === 'number'
        ? { shadow: { type: SHADOW.steering, fields: { STEERING: amount } } }
        : { shadow: { type: SHADOW.steering, fields: { STEERING: 0 } }, block: amount },
  },
});

/** The arithmetic block's ways, as Blockly names them. */
export type ArithmeticOp = 'ADD' | 'MINUS' | 'MULTIPLY' | 'DIVIDE';

/** "… − …" and the other sums: each side a number typed in, or a block. */
export const arithmetic = (
  op: ArithmeticOp,
  a: number | BlockState,
  b: number | BlockState,
): BlockState => ({
  type: 'math_arithmetic',
  fields: { OP: op },
  inputs: { A: valueOf(a), B: valueOf(b) },
});

/** "… < 50" (or >): the number typed in, as the toolbox's comparison has it. */
export const compareTo = (
  a: BlockState | undefined,
  op: 'LT' | 'GT' | 'NEQ',
  value: number,
): BlockState => ({
  type: 'logic_compare',
  fields: { OP: op },
  inputs: { A: a ? valueOf(a) : num(0), B: num(value) },
});
