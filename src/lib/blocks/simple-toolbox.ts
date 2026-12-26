/**
 * The simple blocks' toolbox categories (ADR 0010): Movement, Motors, Light, Sound, Control,
 * Conditions, Sensors, Controller (ADR 0012) and Operators.
 *
 * Movement, Motors, Conditions and Sensors are filled when opened. A new sensor block takes the
 * port of the program's robot's sensor of that kind (ADR 0016, amendment of 2026-12-19: the one on
 * the robot's left of two; `newSensorPort`). Without a robot, or for a kind the robot lacks, a new
 * block takes the port where the hub says such a device is plugged in (./fields/hints.ts); without
 * a hub, the maintainer's bench layout (motors A and B, colour D, distance E, touch F), or with a
 * robot, a port it leaves free. A new motor block takes the robot's motor that is not a wheel (its
 * claw), else a port the robot leaves free, never a wheel (ADR 0016, amendment "new motor blocks
 * take the robot's ports"; `newMotorPorts`); without a robot, a motor the hub sees, else a free
 * port, off the program's wheels. With a robot, "set movement motors" starts on its wheels.
 *
 * Only these flyouts (and the search box and the touch sheet, which show their blocks) choose a
 * port: a block that is opened, pasted, undone, read back from Python or handed over keeps its own.
 */
import type * as Blockly from 'blockly/core';
import { portsWith, type PortHints } from './fields/hints';
import { formatMotorSet, splitPair } from './fields/port';
import { blockText } from './language';
import { SMILE_MATRIX } from './fields/matrix-value';
import { PORTS, STALL_STRENGTH_DEFAULT, type PortName } from './pybricks';
import { robotPorts, robotSensorPorts } from './program-robot';
import { SHADOW } from './simple-definitions';
import { COLOR_VALUE_BLOCK, SWITCH_BLOCK } from './switch';
import { TASKS_BLOCK } from './tasks';
import { WHEN_BLOCK } from './events';
import { MESSAGE_BLOCKS } from './messages';
import { NAV_BLOCKS } from './navigator';
import type { FlyoutItem } from './toolbox';
import { DEFAULT_LINE } from '../robots/line-program';
import { WALL_SECONDS_DEFAULT } from '../robots/wall-program';
import type { RobotProfile, SensorType } from '../robots/profile';

/** How far a new "follow the line … for … mm" or "… between … for … mm" block follows, mm. */
const FOLLOW_DEFAULT_MM = 300;

export interface SimpleToolboxState {
  readonly hints: PortHints;
  /** The robot's wheel ports, when the program has movement blocks; else `null`. */
  readonly movement: readonly [PortName, PortName] | null;
  /**
   * The program's robot (./program-meta.ts), whose sensors new sensor blocks take their ports
   * from; absent or `null`: no robot, and the ports are chosen as before 2026-12-19.
   */
  readonly robot?: RobotProfile | null;
}

const num = (value: number) => ({ shadow: { type: 'math_number', fields: { NUM: value } } });
const text = (value: string) => ({ shadow: { type: 'text', fields: { TEXT: value } } });
const turn = (value: number) => ({ shadow: { type: SHADOW.turn, fields: { ANGLE: value } } });
const steering = (value: number) => ({
  shadow: { type: SHADOW.steering, fields: { STEERING: value } },
});
const percent = (value: number) => ({
  shadow: { type: SHADOW.percent, fields: { PERCENT: value } },
});
/** A column or a row of the hub's 5 × 5 lights, 1 to 5. */
const place = (value: number) => ({
  shadow: { type: SHADOW.place, fields: { PLACE: String(value) } },
});
/**
 * A label, in the blocks' language when its flyout is made (./language.ts); the fixed contents
 * below are put in the language with the toolbox (`localizeToolbox`).
 */
const label = (value: string): FlyoutItem => ({ kind: 'label', text: blockText(value) });
const block = (type: string, extra: Record<string, unknown> = {}): FlyoutItem => ({
  kind: 'block',
  type,
  ...extra,
});

/** Blocks of ADR 0021 that drive the robot but are not named "mp_move…". */
const FIND_PLACE_DRIVES: ReadonlySet<string> = new Set([
  'mp_follow_line',
  'mp_follow_line_until',
  'mp_follow_between',
  'mp_follow_between_until',
  'mp_line_up',
  'mp_square_wall',
]);

/**
 * Blocks that drive the robot (all "mp_move…" blocks but the two settings, the ones that follow a
 * line (on its edge or between two sensors), line up on it or square up on a wall, and the
 * controller's).
 */
export const isMovementBlock = (type: string) =>
  (type.startsWith('mp_move') && type !== 'mp_move_motors' && type !== 'mp_move_wheels') ||
  FIND_PLACE_DRIVES.has(type) ||
  type === 'mp_ctrl_drive';

/**
 * The wheel ports of a program, from its blocks in every tab: "set movement motors"; else, with a
 * robot, the robot's wheels, which the generator drives on (ADR 0016, D4), whether or not a block
 * drives yet (the amendment "new motor blocks take the robot's ports"); else A and B (the
 * generator's default, DEFAULT_MOVEMENT) when a block drives, else `null`.
 */
export function wheelPortsOf(
  blocks: readonly Blockly.Block[],
  robot: RobotProfile | null = null,
): readonly [PortName, PortName] | null {
  const motors = blocks.find((block) => block.type === 'mp_move_motors');
  if (motors) return splitPair(motors.getFieldValue('PORTS') as string);
  if (robot) return [robot.drive.left, robot.drive.right];
  return blocks.some((block) => isMovementBlock(block.type)) ? ['A', 'B'] : null;
}

/**
 * The program's wheels as the toolbox sees them: `movement`, else the robot's wheels when it has
 * a robot, else `null` (no block drives yet).
 */
function programWheels(state: SimpleToolboxState): readonly [PortName, PortName] | null {
  const robot = state.robot ?? null;
  return state.movement ?? (robot ? [robot.drive.left, robot.drive.right] : null);
}

/** Left and right wheel ports for a new "set movement motors" block. */
export function defaultMovementPorts(hints: PortHints): string {
  const motors = portsWith(hints, 'motor');
  const [left, right] = motors;
  return left && right ? `${left}${right}` : 'AB';
}

/**
 * Ports for a new motor block, best first: the motors the hub sees that are not wheels, then the
 * other ports that are not wheels and hold no other device. At most `count`; empty when none fit.
 */
export function defaultMotorPorts(state: SimpleToolboxState, count: number): PortName[] {
  const wheels = new Set<PortName>(state.movement ?? []);
  const seen = portsWith(state.hints, 'motor').filter((port) => !wheels.has(port));
  const busy = (port: PortName) => {
    const hint = state.hints[port];
    return wheels.has(port) || (hint !== undefined && hint !== null && hint.kind !== 'motor');
  };
  const free = PORTS.filter((port) => !seen.includes(port) && !busy(port));
  return [...seen, ...free].slice(0, count);
}

/** The port for a new motor block: a motor the hub sees that is not a wheel, else a free port. */
export function defaultMotorPort(state: SimpleToolboxState): PortName {
  return defaultMotorPorts(state, 1)[0] ?? 'A';
}

/**
 * Ports for a new motor block, best first (ADR 0016, amendment "new motor blocks take the robot's
 * ports"). With a robot: its motors that are not drive wheels (its moving parts, such as the claw),
 * in the Robots page's order; then a motor the hub sees on a port that is none of the robot's
 * devices; then the ports that are none of its devices and where the hub sees nothing else; then
 * any other port. Never a wheel: the robot's, or the program's "set movement motors". At most
 * `count`. Without a robot, `defaultMotorPorts`, as before.
 */
export function newMotorPorts(state: SimpleToolboxState, count: number): PortName[] {
  const robot = state.robot ?? null;
  if (!robot) return defaultMotorPorts(state, count);
  const wheels = new Set<PortName>([
    robot.drive.left,
    robot.drive.right,
    ...(programWheels(state) ?? []),
  ]);
  const devices = new Set<PortName>(robotPorts(robot));
  const empty = (port: PortName) => {
    const hint = state.hints[port];
    return hint === undefined || hint === null;
  };
  const ranked = [
    ...robot.motors.map((motor) => motor.port),
    ...portsWith(state.hints, 'motor').filter((port) => !devices.has(port)),
    ...PORTS.filter((port) => !devices.has(port) && empty(port)),
    ...PORTS,
  ].filter((port) => !wheels.has(port));
  return [...new Set(ranked)].slice(0, count);
}

/** The port for a new motor block (`newMotorPorts`): with a robot, its claw first. */
export function newMotorPort(state: SimpleToolboxState): PortName {
  // A robot leaves at least two ports that are not wheels (six ports, at most four wheels).
  return newMotorPorts(state, 1)[0] ?? defaultMotorPort(state);
}

/**
 * The motors for the Controller's two-motor block: with a robot, the first two of
 * `newMotorPorts`, both ↻ (on the claw robot its claw D, then the free C); without, as before.
 */
export function newMotorSet(state: SimpleToolboxState): string {
  if (!state.robot) return defaultMotorSet(state);
  return formatMotorSet(newMotorPorts(state, 2).map((port) => ({ port, reverse: false })));
}

/**
 * The motors for the Controller's two-motor example (ADR 0010, amendment of 2026-11-29): the
 * first two of defaultMotorPorts, both ↻; one when only one fits.
 */
export function defaultMotorSet(state: SimpleToolboxState): string {
  const ports = defaultMotorPorts(state, 2);
  const chosen = ports.length > 0 ? ports : [defaultMotorPort(state)];
  return formatMotorSet(chosen.map((port) => ({ port, reverse: false })));
}

/** The maintainer's bench layout's sensor ports. */
const BENCH_SENSOR_PORT: Readonly<Record<SensorType, PortName>> = {
  color: 'D',
  distance: 'E',
  force: 'F',
};

/** Without a robot: the first port where the hub sees such a sensor, else the bench layout's. */
export function defaultSensorPort(hints: PortHints, kind: SensorType): PortName {
  return portsWith(hints, kind)[0] ?? BENCH_SENSOR_PORT[kind];
}

/**
 * With a robot that has no sensor of this kind (or no other one): a port the hub sees one on, not
 * in `not`; else the bench layout's port, else the first port in port order, if the robot, the
 * wheels and `not` leave it free and the hub sees nothing else there; else the bench layout's.
 */
function freeSensorPort(
  state: SimpleToolboxState,
  robot: RobotProfile,
  kind: SensorType,
  not: readonly PortName[],
): PortName {
  const seen = portsWith(state.hints, kind).find((port) => !not.includes(port));
  if (seen) return seen;
  const taken = new Set<PortName>([...robotPorts(robot), ...(state.movement ?? []), ...not]);
  const free = (port: PortName) => {
    const hint = state.hints[port];
    return !taken.has(port) && (hint === undefined || hint === null);
  };
  const bench = BENCH_SENSOR_PORT[kind];
  return free(bench) ? bench : (PORTS.find(free) ?? bench);
}

/**
 * The port for a new sensor block (ADR 0016, amendment of 2026-12-19): the program's robot's
 * sensor of that kind, the one on its left when it has two or more (`robotSensorPorts`); a robot
 * without one, a port it leaves free (`freeSensorPort`); no robot, `defaultSensorPort`, as before.
 */
export function newSensorPort(state: SimpleToolboxState, kind: SensorType): PortName {
  const robot = state.robot ?? null;
  if (!robot) return defaultSensorPort(state.hints, kind);
  return robotSensorPorts(robot, kind)[0] ?? freeSensorPort(state, robot, kind, []);
}

/** The bench's distance and touch sensors' ports, taken when the hub says nothing about them. */
const BENCH_SENSORS: readonly PortName[] = ['E', 'F'];

/**
 * The port for a block's second colour sensor (ADR 0021: "follow the line … until … sees the
 * line" and "line up on the line"): with a robot, its other colour sensor (the next from its left
 * to its right), else a port it leaves free; without one, another colour sensor the hub sees, else
 * a port that is not `first`, not a wheel and holds no other device (without a hub, C on the bench
 * layout).
 */
export function defaultSecondColourPort(state: SimpleToolboxState, first: PortName): PortName {
  // With a robot: its next colour sensor from left to right, else a port it leaves free.
  const robot = state.robot ?? null;
  if (robot) {
    return (
      robotSensorPorts(robot, 'color').find((port) => port !== first) ??
      freeSensorPort(state, robot, 'color', [first])
    );
  }
  const seen = portsWith(state.hints, 'color').find((port) => port !== first);
  if (seen) return seen;
  const wheels = new Set<PortName>(state.movement ?? splitPair(defaultMovementPorts(state.hints)));
  const others = PORTS.filter((port) => port !== first && !wheels.has(port));
  const free = (port: PortName) => {
    const hint = state.hints[port];
    return hint === undefined ? !BENCH_SENSORS.includes(port) : hint === null;
  };
  // Six ports less `first` and two wheels leave three, so there is always one.
  return others.find(free) ?? others[0]!;
}

/** The hub's ports on the left of a robot that carries it as the course's claw robot does. */
const LEFT_SIDE: readonly PortName[] = ['B', 'D', 'F'];

/**
 * Two colour sensors' ports, the left one's first, when no robot says which is which: the one on
 * the hub's B, D and F side, as on the course's claw robot (ADR 0022 D5: left D, right C); two on
 * the same side, in port order.
 */
export function leftFirst(a: PortName, b: PortName): readonly [PortName, PortName] {
  const [first, second] = a < b ? [a, b] : [b, a];
  return LEFT_SIDE.includes(second) && !LEFT_SIDE.includes(first)
    ? [second, first]
    : [first, second];
}

export function movementFlyout(state: SimpleToolboxState): FlyoutItem[] {
  // With a robot, a new "set movement motors" starts on its wheels (left B, right A on the claw
  // robot; ADR 0016, amendment "new motor blocks take the robot's ports").
  const wheels = programWheels(state);
  const ports = wheels ? wheels.join('') : defaultMovementPorts(state.hints);
  const colour = newSensorPort(state, 'color');
  const stopColour = defaultSecondColourPort(state, colour);
  // "follow the line between …" and "line up on the line" take the same two colour sensors: the
  // robot's leftmost and rightmost when it has two or more (ADR 0016, amendment of 2026-12-19),
  // else by the hub's sides: D left and C right without a hub (`leftFirst`).
  const own = state.robot ? robotSensorPorts(state.robot, 'color') : [];
  const [leftColour, rightColour] =
    own.length >= 2 ? [own[0]!, own[own.length - 1]!] : leftFirst(colour, stopColour);
  return [
    label('Drive a robot with two wheel motors.'),
    block('mp_move_motors', { fields: { PORTS: ports } }),
    block('mp_move', {
      fields: { DIRECTION: 'FORWARD', UNIT: 'ROTATIONS' },
      inputs: { AMOUNT: num(1) },
    }),
    block('mp_move_turn', { inputs: { ANGLE: turn(90) } }),
    block('mp_move_start', { fields: { DIRECTION: 'FORWARD' } }),
    block('mp_move_start_steering', { inputs: { STEERING: steering(30) } }),
    block('mp_move_stop'),
    // ADR 0021, D7: after the blocks that drive, under a label of their own.
    label('Find your place: lines and walls'),
    block('mp_move_until', { fields: { DIRECTION: 'FORWARD', PORT: colour, TARGET: 'LINE' } }),
    block('mp_line_set', {
      inputs: { ON_LINE: num(DEFAULT_LINE.onLine), ON_MAT: num(DEFAULT_LINE.onMat) },
    }),
    block('mp_follow_line', {
      fields: { PORT: colour, EDGE: 'LEFT' },
      inputs: { MM: num(FOLLOW_DEFAULT_MM) },
    }),
    block('mp_follow_line_until', {
      fields: { PORT: colour, EDGE: 'LEFT', STOP_PORT: stopColour },
    }),
    block('mp_follow_between', {
      fields: { LEFT_PORT: leftColour, RIGHT_PORT: rightColour },
      inputs: { MM: num(FOLLOW_DEFAULT_MM) },
    }),
    block('mp_follow_between_until', {
      fields: { LEFT_PORT: leftColour, RIGHT_PORT: rightColour },
    }),
    block('mp_line_up', {
      fields: { DIRECTION: 'FORWARD', LEFT_PORT: leftColour, RIGHT_PORT: rightColour },
    }),
    // Backward first: robots usually back into the wall.
    block('mp_square_wall', {
      fields: { DIRECTION: 'BACKWARD' },
      inputs: { SECONDS: num(WALL_SECONDS_DEFAULT) },
    }),
    // ADR 0020, asked for on 2026-12-01: back up until the wall stops the robot, however far it is.
    label('Back up until the wall stops the robot'),
    block('mp_move_start', {
      fields: { DIRECTION: 'BACKWARD' },
      next: {
        block: {
          type: 'mp_wait_until',
          inputs: { CONDITION: { block: { type: 'mp_move_stalled' } } },
          next: { block: { type: 'mp_move_stop' } },
        },
      },
    }),
    block('mp_move_stalled'),
    label('Stop for a moment, then go on (wait is in Control)'),
    block('mp_move_stop', {
      next: { block: { type: 'mp_wait_seconds', inputs: { SECONDS: num(1) } } },
    }),
    block('mp_move_speed', { inputs: { SPEED: percent(50) } }),
    label('For exact turns and millimetres, measure your robot:'),
    block('mp_move_wheels', { fields: { WHEEL: 56, TRACK: 112 } }),
  ];
}

export function motorsFlyout(state: SimpleToolboxState): FlyoutItem[] {
  // With a robot, its claw (or other motor that is not a wheel), else a port it leaves free.
  const PORT = newMotorPort(state);
  return [
    // Asked for on 2026-11-29: a child wanted two motors to turn together, and found one motor
    // per block.
    label('⊕ on a motor block adds a motor: they turn at the same time'),
    block('mp_motor_run_for', {
      fields: { PORT, DIRECTION: 'CLOCKWISE', UNIT: 'ROTATIONS' },
      inputs: { AMOUNT: num(1) },
    }),
    block('mp_motor_start', { fields: { PORT, DIRECTION: 'CLOCKWISE' } }),
    block('mp_motor_stop_simple', { fields: { PORT } }),
    block('mp_motor_set_speed', { fields: { PORT }, inputs: { SPEED: percent(75) } }),
    block('mp_motor_position', { fields: { PORT } }),
    block('mp_motor_reset_position', { fields: { PORT } }),
    block('mp_motor_run_to', { fields: { PORT }, inputs: { ANGLE: num(0) } }),
    // ADR 0020: a claw or an arm that turns until something stops it. One motor at a time.
    label('Until something stops it: a claw closing, an arm at its end'),
    block('mp_motor_run_until_stalled', {
      fields: { PORT, DIRECTION: 'CLOCKWISE', STRENGTH: STALL_STRENGTH_DEFAULT },
    }),
    block('mp_motor_stalled', { fields: { PORT } }),
  ];
}

export function sensorsFlyout(state: SimpleToolboxState): FlyoutItem[] {
  const colour = newSensorPort(state, 'color');
  const distance = newSensorPort(state, 'distance');
  const touch = newSensorPort(state, 'force');
  return [
    label('Colour sensor'),
    block('mp_sensor_color_is', { fields: { PORT: colour, COLOR: 'RED' } }),
    block('mp_sensor_reflection', { fields: { PORT: colour } }),
    label('Distance sensor'),
    block('mp_sensor_closer', { fields: { PORT: distance }, inputs: { DISTANCE: num(100) } }),
    block('mp_sensor_distance', { fields: { PORT: distance } }),
    label('Touch sensor'),
    block('mp_sensor_pressed', { fields: { PORT: touch } }),
    block('mp_sensor_force', { fields: { PORT: touch } }),
    label('Hub'),
    block('mp_hub_tilt'),
    block('mp_hub_button'),
    block('mp_timer'),
    block('mp_timer_reset'),
    label('Show a value in the Monitor and the Plotter'),
    block('mp_plot', {
      fields: { LABEL: 'distance' },
      inputs: {
        VALUE: {
          ...num(0),
          block: { type: 'mp_sensor_distance', fields: { PORT: distance } },
        },
      },
    }),
    block('mp_print', { inputs: { VALUE: text('Hello') } }),
  ];
}

/**
 * The Conditions category: "if" with its "else if" and "else", "switch on" (./switch.ts), then the
 * questions a condition asks, all true or false. The same "if" blocks are in Control too.
 */
export function conditionsFlyout(state: SimpleToolboxState): FlyoutItem[] {
  const colour = newSensorPort(state, 'color');
  const distance = newSensorPort(state, 'distance');
  const touch = newSensorPort(state, 'force');
  const colourCase = (value: string) => ({
    shadow: { type: COLOR_VALUE_BLOCK, fields: { COLOR: value } },
  });
  return [
    label('If something is true, do the blocks inside'),
    block('controls_if'),
    block('controls_if', { extraState: { hasElse: true } }),
    block('controls_if', { extraState: { elseIfCount: 1, hasElse: true } }),
    label('Switch: check one thing once, then do the case it matches (⊕ adds a case)'),
    block(SWITCH_BLOCK, {
      extraState: { cases: 2 },
      inputs: {
        VALUE: { block: { type: 'mp_sensor_color', fields: { PORT: colour } } },
        CASE0: colourCase('RED'),
        CASE1: colourCase('BLUE'),
      },
    }),
    block(SWITCH_BLOCK, { extraState: { cases: 2 }, inputs: { CASE0: num(1), CASE1: num(2) } }),
    label('Questions: each one is true or false'),
    block('mp_sensor_color_is', { fields: { PORT: colour, COLOR: 'RED' } }),
    block('mp_sensor_closer', { fields: { PORT: distance }, inputs: { DISTANCE: num(100) } }),
    block('mp_sensor_pressed', { fields: { PORT: touch } }),
    block('mp_hub_button', { fields: { BUTTON: 'LEFT' } }),
    block('logic_compare', { inputs: { A: num(0), B: num(50) } }),
    block('logic_operation'),
    block('logic_negate'),
    block('logic_boolean'),
    // ADR 0025, D1 C: the same questions, asked all the time beside the program.
    label('When it happens: the blocks under “when” run while the program goes on'),
    block(WHEN_BLOCK, {
      inputs: {
        CONDITION: {
          block: { type: 'mp_sensor_color_is', fields: { PORT: colour, COLOR: 'RED' } },
        },
      },
    }),
    block(WHEN_BLOCK, {
      inputs: {
        CONDITION: {
          block: {
            type: 'mp_sensor_closer',
            fields: { PORT: distance },
            inputs: { DISTANCE: num(100) },
          },
        },
      },
    }),
    label('Colours, for “switch on” and for comparing'),
    block('mp_sensor_color', { fields: { PORT: colour } }),
    block(COLOR_VALUE_BLOCK, { fields: { COLOR: 'RED' } }),
    label('Idea: red light when something is close, green when not'),
    block('controls_if', {
      extraState: { hasElse: true },
      inputs: {
        IF0: {
          block: {
            type: 'mp_sensor_closer',
            fields: { PORT: distance },
            inputs: { DISTANCE: num(100) },
          },
        },
        DO0: { block: { type: 'mp_light_button', fields: { COLOR: 'RED' } } },
        ELSE: { block: { type: 'mp_light_button', fields: { COLOR: 'GREEN' } } },
      },
    }),
  ];
}

/** The Controller category: ready-made driving first, then each block, then ideas. */
export function controllerFlyout(state: SimpleToolboxState): FlyoutItem[] {
  // The drive block uses the wheels, so a motor block here avoids them even before it is placed.
  // With a robot, its wheels are the wheels (and its claw comes first).
  const wheels: SimpleToolboxState = {
    ...state,
    movement: programWheels(state) ?? ['A', 'B'],
  };
  const PORT = newMotorPort(wheels);
  const use = { type: 'mp_ctrl_use', fields: { CONTROLLER: 'XBOX' } };
  const drive = { type: 'mp_ctrl_drive', fields: { STYLE: 'ONE_STICK' } };
  const motor = { type: 'mp_ctrl_motor', fields: { SOURCE: 'A_B', MOTORS: `${PORT}+` } };
  const triggers = {
    type: 'mp_ctrl_motor',
    fields: { SOURCE: 'TRIGGERS', MOTORS: newMotorSet(wheels) },
  };
  // The ready-made group only drives: a motor block in it needs a motor on its port, and a
  // missing one stops the program before it looks for the controller (./hardware.ts; asked for on
  // 2026-11-08 after exactly that happened). The motor block is offered on its own below.
  return [
    label('Drive with a controller. Menu (☰) stops the program.'),
    block(use.type, {
      fields: use.fields,
      next: { block: { type: 'mp_forever', inputs: { DO: { block: drive } } } },
    }),
    label('One block at a time; put them inside “repeat forever”'),
    block(use.type, { fields: use.fields }),
    block(drive.type, { fields: drive.fields }),
    block(motor.type, { fields: motor.fields }),
    block('mp_ctrl_rumble', { fields: { KIND: 'SHORT' } }),
    label('Two motors together: RT turns them, LT the other way, faster the harder you press'),
    block(triggers.type, { fields: triggers.fields }),
    label('Buttons, sticks and triggers: tap one to see it on the controller'),
    block('mp_ctrl_pressed', { fields: { BUTTON: 'A' } }),
    block('mp_ctrl_clicked', { fields: { BUTTON: 'A' } }),
    block('mp_ctrl_value', { fields: { VALUE: 'LEFT_Y' } }),
    label('Ideas'),
    block('mp_wait_until', {
      inputs: { CONDITION: { block: { type: 'mp_ctrl_pressed', fields: { BUTTON: 'A' } } } },
    }),
    block('controls_if', {
      inputs: {
        IF0: { block: { type: 'mp_ctrl_clicked', fields: { BUTTON: 'X' } } },
        DO0: { block: { type: 'mp_ctrl_rumble', fields: { KIND: 'TWICE' } } },
      },
    }),
    // ADR 0025, D1 C: a button that works whatever the program is doing.
    block(WHEN_BLOCK, {
      inputs: { CONDITION: { block: { type: 'mp_ctrl_pressed', fields: { BUTTON: 'Y' } } } },
      next: { block: { type: 'mp_ctrl_rumble', fields: { KIND: 'SHORT' } } },
    }),
    block('mp_plot', {
      fields: { LABEL: 'left_stick' },
      inputs: {
        VALUE: { ...num(0), block: { type: 'mp_ctrl_value', fields: { VALUE: 'LEFT_Y' } } },
      },
    }),
  ];
}

export const LIGHT_CONTENTS: readonly FlyoutItem[] = [
  block('mp_light_show_for', { fields: { PICTURE: SMILE_MATRIX }, inputs: { SECONDS: num(2) } }),
  block('mp_light_show', { fields: { PICTURE: SMILE_MATRIX } }),
  block('mp_light_write', { inputs: { TEXT: text('Hello') } }),
  block('mp_light_off'),
  block('mp_light_pixel', {
    inputs: { COLUMN: place(3), ROW: place(3), BRIGHTNESS: percent(100) },
  }),
  block('mp_light_button', { fields: { COLOR: 'GREEN' } }),
  block('mp_light_button_off'),
];

export const SOUND_CONTENTS: readonly FlyoutItem[] = [
  block('mp_sound_note', { fields: { NOTE: '262' }, inputs: { SECONDS: num(0.5) } }),
  block('mp_sound_beep'),
  block('mp_sound_volume', { inputs: { VOLUME: percent(100) } }),
];

/**
 * The "Where am I" blocks (ADR 0027): keep track from where the robot starts, the lines whose place
 * is known, then where it is, and moves by it.
 */
export const NAVIGATOR_CONTENTS: readonly FlyoutItem[] = [
  label('Keep track of where the robot is, like a navigator'),
  block(NAV_BLOCKS.start, { inputs: { X: num(200), Y: num(300), FACING: num(0) } }),
  block(NAV_BLOCKS.line, { fields: { AXIS: 'X' }, inputs: { AT: num(600) } }),
  block(NAV_BLOCKS.line, { fields: { AXIS: 'Y' }, inputs: { AT: num(300) } }),
  label('Where it thinks it is, and moves by it'),
  block(NAV_BLOCKS.where, { fields: { WHAT: 'X' } }),
  block(NAV_BLOCKS.where, { fields: { WHAT: 'Y' } }),
  block(NAV_BLOCKS.where, { fields: { WHAT: 'FACING' } }),
  block(NAV_BLOCKS.driveTo, { inputs: { X: num(800), Y: num(300) } }),
  block(NAV_BLOCKS.face, { inputs: { FACING: num(90) } }),
];

/** The Messages blocks (ADR 0026, D3), for robots that tell each other things. */
export const MESSAGES_CONTENTS: readonly FlyoutItem[] = [
  block(MESSAGE_BLOCKS.send, { inputs: { MESSAGE: text('go') } }),
  block(MESSAGE_BLOCKS.wait, { inputs: { MESSAGE: text('go') } }),
  block(MESSAGE_BLOCKS.last),
];

export const CONTROL_CONTENTS: readonly FlyoutItem[] = [
  block('mp_wait_seconds', { inputs: { SECONDS: num(1) } }),
  block('controls_repeat_ext', { inputs: { TIMES: num(4) } }),
  block('mp_forever'),
  block('controls_if'),
  block('controls_if', { extraState: { hasElse: true } }),
  block('mp_wait_until'),
  block('controls_whileUntil'),
  block(TASKS_BLOCK, { extraState: { parts: 2 } }),
  block('mp_stop_program'),
  // ADR 0025, D1 C: a stack of its own beside the program; more ready-made ones in Conditions.
  label('When something happens: the blocks under it run while the program goes on'),
  block(WHEN_BLOCK, {
    inputs: { CONDITION: { block: { type: 'mp_hub_button', fields: { BUTTON: 'LEFT' } } } },
  }),
];

export const OPERATOR_CONTENTS: readonly FlyoutItem[] = [
  block('math_arithmetic', { inputs: { A: num(1), B: num(1) } }),
  block('math_random_int', { inputs: { FROM: num(1), TO: num(10) } }),
  block('logic_compare', { inputs: { A: num(0), B: num(50) } }),
  block('logic_operation'),
  block('logic_negate'),
  block('math_round', { inputs: { NUM: num(3.1) } }),
  block('math_modulo', { inputs: { DIVIDEND: num(10), DIVISOR: num(3) } }),
  block('math_number', { fields: { NUM: 0 } }),
  block('text_join'),
];
