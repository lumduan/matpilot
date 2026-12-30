/**
 * The toolbox. A search box first (./search.ts), then the simple blocks (ADR 0010,
 * ./simple-toolbox.ts): Movement, Motors, Light,
 * Sound, Control, Conditions, Sensors, Controller, Operators, Variables and Functions. Then "Advanced", which folds open like
 * MakeCode's, with the detailed blocks (ADR 0008): Setup, Output, Input, Flow, Data, Other.
 *
 * Setup, Output and Input are filled when opened, from the devices in the "set up" block, so a
 * new block already names the user's motor or sensor, and a new set-up block takes the next free
 * port of the maintainer's bench layout (A, B, C motors; D colour; E distance; F touch). With a
 * robot (ADR 0016, amendment of 2026-12-19), a new sensor's set-up block takes the robot's next
 * sensor of that kind that is not set up yet, from its left to its right, else a port the robot
 * leaves free; a new motor's takes the robot's next motor that is not a wheel and not set up yet,
 * else a port the robot leaves free, never a wheel (the amendment "new motor blocks take the
 * robot's ports").
 */
import { blockText } from './language';
import { DEVICES, DEVICE_TYPES, PORTS, type DeviceType, type PortName } from './pybricks';
import { robotPorts, robotSensorPorts } from './program-robot';
import type { RobotProfile, SensorType } from '../robots/profile';
import {
  CONTROL_CONTENTS,
  LIGHT_CONTENTS,
  OPERATOR_CONTENTS,
  SOUND_CONTENTS,
  MESSAGES_CONTENTS,
  NAVIGATOR_CONTENTS,
} from './simple-toolbox';
import { SWITCH_BLOCK } from './switch';
import { TASKS_BLOCK } from './tasks';
import { WHEN_BLOCK } from './events';
import { LIST_CONTENTS } from './lists';

export type FlyoutItem = Record<string, unknown> & {
  readonly kind: 'block' | 'label' | 'sep' | 'button';
};

/** What the dynamic categories need to know about the workspace. */
export interface ToolboxState {
  /** Devices in the "set up" block, in order. */
  readonly devices: readonly {
    readonly type: DeviceType;
    readonly variableId: string;
    readonly name: string;
    readonly port: PortName;
  }[];
  /** Every device variable's name, by type, whether or not it is set up. */
  readonly variableNames: Readonly<Record<DeviceType, readonly string[]>>;
  /** Whether the workspace has a "set up" block (it is optional since ADR 0010). */
  readonly hasSetupBlock: boolean;
  /**
   * The program's robot (./program-meta.ts): a new sensor's set-up block takes its port from it.
   * Absent or `null`: no robot, the bench layout as before.
   */
  readonly robot?: RobotProfile | null;
}

const num = (value: number) => ({ shadow: { type: 'math_number', fields: { NUM: value } } });
const text = (value: string) => ({ shadow: { type: 'text', fields: { TEXT: value } } });
/** A label, in the blocks' language when its flyout is made (./language.ts). */
const label = (value: string): FlyoutItem => ({ kind: 'label', text: blockText(value) });
const block = (type: string, extra: Record<string, unknown> = {}): FlyoutItem => ({
  kind: 'block',
  type,
  ...extra,
});

/** A fresh name for a new device of this type: "motor", then "motor 2", ... */
export function nextDeviceName(type: DeviceType, taken: readonly string[]): string {
  const base = DEVICES[type].defaultName;
  const used = new Set(taken.map((name) => name.toLowerCase()));
  if (!used.has(base)) return base;
  for (let i = 2; ; i += 1) {
    if (!used.has(`${base} ${i}`)) return `${base} ${i}`;
  }
}

/** The bench-layout port for a new device of this type, else the first free port. */
export function nextFreePort(type: DeviceType, used: readonly PortName[]): PortName {
  const taken = new Set(used);
  const preferred: readonly PortName[] = DEVICES[type].preferredPorts;
  return (
    preferred.find((port) => !taken.has(port)) ??
    PORTS.find((port) => !taken.has(port)) ??
    preferred[0] ??
    'A'
  );
}

/** The kind of sensor a device type is, as a robot profile names it; `null` for a motor. */
const SENSOR_KIND: Readonly<Record<DeviceType, SensorType | null>> = {
  Motor: null,
  ColorSensor: 'color',
  UltrasonicSensor: 'distance',
  ForceSensor: 'force',
};

/**
 * The port for a new set-up block of this type. With a robot: for a sensor, the robot's next
 * sensor of that kind that `used` does not hold (left to right); for a motor, the robot's next
 * motor that is not a wheel and that `used` does not hold (its claw); else the next free port that
 * the robot does not use either; and a motor never on a wheel. Without a robot, `nextFreePort`, as
 * before.
 */
export function newSetupPort(
  type: DeviceType,
  used: readonly PortName[],
  robot: RobotProfile | null = null,
): PortName {
  if (!robot) return nextFreePort(type, used);
  const kind = SENSOR_KIND[type];
  const wheels: readonly PortName[] = [robot.drive.left, robot.drive.right];
  const own = kind
    ? robotSensorPorts(robot, kind)
    : robot.motors.map((motor) => motor.port).filter((port) => !wheels.includes(port));
  const taken = [...used, ...robotPorts(robot)];
  const ownFree = own.find((port) => !used.includes(port));
  if (ownFree) return ownFree;
  const free = nextFreePort(type, taken);
  if (!taken.includes(free)) return free;
  // Every port is taken: a motor still keeps off the wheels.
  return kind
    ? free
    : (PORTS.find((port) => !wheels.includes(port) && !used.includes(port)) ??
        PORTS.find((port) => !wheels.includes(port))!);
}

export function setupFlyout(state: ToolboxState): FlyoutItem[] {
  const usedPorts = state.devices.map((device) => device.port);
  const items: FlyoutItem[] = state.hasSetupBlock
    ? [label('Drag these into the “set up” block. Each device gets a name and a port.')]
    : [
        label('Start with a “set up” block, then drag devices into it.'),
        block('mp_setup'),
        label('Each device gets a name and a port.'),
      ];
  for (const type of DEVICE_TYPES) {
    const setUp = new Set(
      state.devices.filter((device) => device.type === type).map((device) => device.name),
    );
    // Reuse a name that has no set-up block (for example after deleting one), else a new name.
    const name =
      state.variableNames[type].find((existing) => !setUp.has(existing)) ??
      nextDeviceName(type, state.variableNames[type]);
    items.push(
      block(DEVICES[type].setupBlock, {
        fields: { VAR: { name, type }, PORT: newSetupPort(type, usedPorts, state.robot ?? null) },
      }),
    );
  }
  return items;
}

/** The field value that makes a new block name the first device of this type, if any. */
function deviceRef(state: ToolboxState, type: DeviceType, field: string) {
  const device = state.devices.find((item) => item.type === type);
  return device ? { [field]: { id: device.variableId } } : {};
}

function missing(state: ToolboxState, type: DeviceType): FlyoutItem[] {
  return state.devices.some((device) => device.type === type)
    ? []
    : [
        {
          kind: 'label',
          text: blockText('No {device} set up yet: add one under Setup first.', {
            device: blockText(DEVICES[type].label),
          }),
        },
      ];
}

export function outputFlyout(state: ToolboxState): FlyoutItem[] {
  const motor = deviceRef(state, 'Motor', 'MOTOR');
  const fields = (extra: Record<string, unknown> = {}) => ({ fields: { ...motor, ...extra } });
  return [
    label('Motors'),
    ...missing(state, 'Motor'),
    block('mp_motor_run_angle', {
      ...fields(),
      inputs: { SPEED: num(500), ANGLE: num(360) },
    }),
    block('mp_motor_run_target', { ...fields(), inputs: { SPEED: num(500), TARGET: num(0) } }),
    block('mp_motor_run_time', { ...fields(), inputs: { SPEED: num(500), TIME: num(1000) } }),
    block('mp_motor_run', { ...fields(), inputs: { SPEED: num(500) } }),
    block('mp_motor_dc', { ...fields(), inputs: { DUTY: num(50) } }),
    block('mp_motor_stop', fields()),
    block('mp_motor_reset_angle', { ...fields(), inputs: { ANGLE: num(0) } }),
    label('Hub'),
    block('mp_hub_light_on', { fields: { COLOR: 'GREEN' } }),
    block('mp_hub_light_off'),
    block('mp_hub_display_icon'),
    block('mp_hub_display_number', { inputs: { NUMBER: num(42) } }),
    block('mp_hub_display_text', { inputs: { TEXT: text('Hello') } }),
    block('mp_hub_display_off'),
    block('mp_hub_beep', { inputs: { FREQUENCY: num(500), DURATION: num(100) } }),
  ];
}

export function inputFlyout(state: ToolboxState): FlyoutItem[] {
  const motor = { fields: deviceRef(state, 'Motor', 'MOTOR') };
  const color = { fields: deviceRef(state, 'ColorSensor', 'SENSOR') };
  const distance = { fields: deviceRef(state, 'UltrasonicSensor', 'SENSOR') };
  const touch = { fields: deviceRef(state, 'ForceSensor', 'SENSOR') };
  return [
    label('Motors'),
    ...missing(state, 'Motor'),
    block('mp_motor_angle', motor),
    block('mp_motor_speed', motor),
    label('Colour sensor'),
    ...missing(state, 'ColorSensor'),
    block('mp_color_sees', color),
    block('mp_color_reflection', color),
    block('mp_color_ambient', color),
    label('Distance sensor'),
    ...missing(state, 'UltrasonicSensor'),
    block('mp_ultrasonic_distance', distance),
    label('Touch sensor'),
    ...missing(state, 'ForceSensor'),
    block('mp_force_pressed', touch),
    block('mp_force_touched', touch),
    block('mp_force_force', touch),
    label('Hub'),
    block('mp_hub_button'),
    block('mp_hub_tilt'),
    label('Timer'),
    block('mp_timer'),
    block('mp_timer_reset'),
  ];
}

/** The static part of the toolbox; `custom` categories are filled when they open. */
export const TOOLBOX = {
  kind: 'categoryToolbox',
  contents: [
    // The search box (./search.ts): a category whose row is a text box.
    { kind: 'search', name: 'Search', categorystyle: 'mp_setup_category' },
    {
      kind: 'category',
      name: 'Movement',
      picture: 'movement',
      categorystyle: 'mp_movement_category',
      custom: 'MP_MOVEMENT',
    },
    {
      kind: 'category',
      name: 'Motors',
      picture: 'motors',
      categorystyle: 'mp_motor_category',
      custom: 'MP_MOTORS',
    },
    {
      kind: 'category',
      name: 'Light',
      picture: 'light',
      categorystyle: 'mp_light_category',
      contents: LIGHT_CONTENTS,
    },
    {
      kind: 'category',
      name: 'Sound',
      picture: 'sound',
      categorystyle: 'mp_sound_category',
      contents: SOUND_CONTENTS,
    },
    {
      kind: 'category',
      name: 'Control',
      picture: 'control',
      categorystyle: 'loop_category',
      contents: CONTROL_CONTENTS,
    },
    {
      kind: 'category',
      name: 'Conditions',
      picture: 'conditions',
      categorystyle: 'loop_category',
      custom: 'MP_CONDITIONS',
    },
    {
      kind: 'category',
      name: 'Sensors',
      picture: 'sensors',
      categorystyle: 'mp_sensor_category',
      custom: 'MP_SENSORS',
    },
    {
      kind: 'category',
      name: 'Where am I',
      picture: 'where',
      categorystyle: 'mp_nav_category',
      contents: NAVIGATOR_CONTENTS,
    },
    {
      kind: 'category',
      name: 'Controller',
      picture: 'controller',
      categorystyle: 'mp_controller_category',
      custom: 'MP_CONTROLLER',
    },
    {
      kind: 'category',
      name: 'Messages',
      picture: 'messages',
      categorystyle: 'mp_message_category',
      contents: MESSAGES_CONTENTS,
    },
    {
      kind: 'category',
      name: 'Operators',
      picture: 'operators',
      categorystyle: 'math_category',
      contents: OPERATOR_CONTENTS,
    },
    {
      kind: 'category',
      name: 'Variables',
      picture: 'variables',
      categorystyle: 'variable_category',
      custom: 'MP_VARIABLES',
    },
    {
      kind: 'category',
      name: 'Lists',
      picture: 'lists',
      categorystyle: 'mp_list_category',
      custom: 'MP_LISTS',
    },
    {
      kind: 'category',
      name: 'Functions',
      picture: 'functions',
      categorystyle: 'mp_function_category',
      custom: 'MP_FUNCTIONS',
    },
    { kind: 'sep' },
    {
      kind: 'category',
      name: 'Advanced',
      picture: 'advanced',
      categorystyle: 'mp_setup_category',
      expanded: 'false',
      contents: [
        {
          kind: 'category',
          name: 'Setup',
          picture: 'setup',
          categorystyle: 'mp_setup_category',
          custom: 'MP_SETUP',
        },
        {
          kind: 'category',
          name: 'Output',
          picture: 'motors',
          categorystyle: 'mp_output_category',
          custom: 'MP_OUTPUT',
        },
        {
          kind: 'category',
          name: 'Input',
          picture: 'sensors',
          categorystyle: 'mp_input_category',
          custom: 'MP_INPUT',
        },
        {
          kind: 'category',
          name: 'Flow',
          picture: 'control',
          categorystyle: 'loop_category',
          contents: [
            block('mp_wait', { inputs: { TIME: num(1000) } }),
            block('mp_wait_until'),
            block('controls_repeat_ext', { inputs: { TIMES: num(4) } }),
            block('mp_forever'),
            block('controls_whileUntil'),
            block('controls_if'),
            block('controls_if', { extraState: { hasElse: true } }),
            block('controls_if', { extraState: { elseIfCount: 1, hasElse: true } }),
            block(SWITCH_BLOCK, {
              extraState: { cases: 2 },
              inputs: { CASE0: num(1), CASE1: num(2) },
            }),
            block(TASKS_BLOCK, { extraState: { parts: 2 } }),
            block(WHEN_BLOCK, {
              inputs: {
                CONDITION: { block: { type: 'mp_hub_button', fields: { BUTTON: 'LEFT' } } },
              },
            }),
            block('controls_flow_statements'),
            block('mp_stop_program'),
            label('Conditions'),
            block('logic_compare', { inputs: { A: num(0), B: num(0) } }),
            block('logic_operation'),
            block('logic_negate'),
            block('logic_boolean'),
          ],
        },
        {
          kind: 'category',
          name: 'Data',
          picture: 'operators',
          categorystyle: 'math_category',
          contents: [
            block('math_number', { fields: { NUM: 0 } }),
            block('math_arithmetic', { inputs: { A: num(1), B: num(1) } }),
            block('math_modulo', { inputs: { DIVIDEND: num(10), DIVISOR: num(3) } }),
            block('math_round', { inputs: { NUM: num(3.1) } }),
            block('math_random_int', { inputs: { FROM: num(1), TO: num(100) } }),
            block('text'),
            block('text_join'),
          ],
        },
        {
          kind: 'category',
          name: 'Other',
          picture: 'other',
          categorystyle: 'mp_other_category',
          contents: [
            block('mp_print', { inputs: { VALUE: text('Hello') } }),
            block('mp_plot', { inputs: { VALUE: num(0) } }),
            label('The Plotter draws every “plot” name as a line.'),
          ],
        },
      ],
    },
  ],
} as const;

/**
 * Every block a toolbox category lists, not counting the categories filled when opened, but with
 * the Lists blocks as they are before a program has a list (./lists.ts).
 */
export function staticToolboxBlocks(): FlyoutItem[] {
  const walk = (items: readonly unknown[]): FlyoutItem[] =>
    items.flatMap((item) => {
      const entry = item as { kind: string; contents?: readonly unknown[] };
      if (entry.kind === 'block') return [entry as FlyoutItem];
      return entry.contents ? walk(entry.contents) : [];
    });
  return [...walk(TOOLBOX.contents), ...LIST_CONTENTS];
}
