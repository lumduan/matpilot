/**
 * What the blocks being generated need, collected while ./generator.ts generates a program:
 * imports, the hub, the timer, and, for the simple blocks (./simple-definitions.ts), the devices
 * they use by port, the drive base, and helper functions. ./generator.ts turns this into the
 * Config, Setup and Helpers sections.
 */
import * as Blockly from 'blockly/core';
import { Order, pythonGenerator } from 'blockly/python';
import { LINE_NAMES } from '../robots/line-program';
import { WALL_NAMES } from '../robots/wall-program';
import { LISTS } from './names';
import { PORTS, type PortName } from './pybricks';
import { SETUP_MODULE } from './tabs';

export const INDENT = '    ';

/** Devices the simple blocks create by port. */
export const PORT_DEVICES = {
  Motor: { pythonClass: 'Motor', prefix: 'motor', label: 'motor' },
  ColorSensor: { pythonClass: 'ColorSensor', prefix: 'colour_sensor', label: 'colour sensor' },
  UltrasonicSensor: {
    pythonClass: 'UltrasonicSensor',
    prefix: 'distance_sensor',
    label: 'distance sensor',
  },
  ForceSensor: { pythonClass: 'ForceSensor', prefix: 'touch_sensor', label: 'touch sensor' },
} as const;

export type PortDeviceKind = keyof typeof PORT_DEVICES;

/** The Python name of a device the simple blocks create: `motor_a`, `colour_sensor_d`, ... */
export function portDeviceName(kind: PortDeviceKind, port: PortName): string {
  return `${PORT_DEVICES[kind].prefix}_${port.toLowerCase()}`;
}

/** The Python name of a motor's speed, in degrees per second: `motor_a_speed`. */
export function motorSpeedName(port: PortName): string {
  return `${portDeviceName('Motor', port)}_speed`;
}

/** Names the drive base code defines. */
export const ROBOT = {
  robot: 'robot',
  left: 'left_wheel',
  right: 'right_wheel',
  leftPort: 'LEFT_WHEEL_PORT',
  rightPort: 'RIGHT_WHEEL_PORT',
  wheelDiameter: 'WHEEL_DIAMETER_MM',
  axleTrack: 'AXLE_TRACK_MM',
} as const;

/** Names the controller blocks define (./controller-generator.ts, ADR 0012). */
export const CONTROLLER = {
  controller: 'controller',
  memory: 'controller_memory',
  report: 'controller_report',
  buttons: 'CONTROLLER_BUTTONS',
  searchMs: 'CONTROLLER_SEARCH_MS',
  reportMs: 'CONTROLLER_REPORT_MS',
  read: 'read_controller',
  lost: 'controller_lost',
  error: 'controller_error',
} as const;

/**
 * Names the message blocks define (./messages.ts, ADR 0026 D3): the hub's radio, and the
 * channels this robot sends and hears on, in Config (hub code rule 3).
 */
export const RADIO = {
  radio: 'radio',
  send: 'RADIO_SEND_CHANNEL',
  hear: 'RADIO_HEAR_CHANNEL',
} as const;

/**
 * Names the "Where am I" blocks define (./navigator.ts, ADR 0027): the navigator task, its helpers,
 * where it thinks the robot is, the lines it knows, and its constants in Config (hub code rule 3).
 */
export const NAV = {
  task: 'navigator',
  state: 'nav',
  lines: 'nav_lines',
  sensors: 'NAV_SENSORS',
  gate: 'NAV_GATE_MM',
  width: 'NAV_LINE_WIDTH_MM',
  report: 'NAV_REPORT_MS',
  across: 'NAV_ACROSS',
  start: 'nav_start',
  line: 'nav_line',
  fix: 'nav_fix',
  face: 'nav_face',
  driveTo: 'nav_drive_to',
  x: 'nav_x',
  y: 'nav_y',
  facing: 'nav_facing',
} as const;

/** Names the "motors …" blocks define (./simple-generator.ts, ADR 0010 amendment of 2026-11-29). */
export const MOTORS = {
  wait: 'wait_for_motors',
  amount: 'motors_amount',
} as const;

/**
 * The name "light column … row … at …" defines when a column or a row is not a plain number
 * (./simple-generator.ts, ADR 0010 amendment of 2026-12-26).
 */
export const LIGHTS = { at: 'light_at' } as const;

/** Every Python name the simple blocks may define, so user variables never take one. */
export const SIMPLE_RESERVED: readonly string[] = [
  ...Object.values(ROBOT),
  ...PORTS.flatMap((port) => [
    ...(Object.keys(PORT_DEVICES) as PortDeviceKind[]).map((kind) => portDeviceName(kind, port)),
    motorSpeedName(port),
  ]),
  'DriveBase',
  'set_movement_speed',
  'drive_with_steering',
  ...Object.values(MOTORS),
  ...Object.values(LIGHTS),
  ...Object.values(CONTROLLER),
  ...Object.values(RADIO),
  'BLERadio',
  ...Object.values(NAV),
  ...Object.values(LISTS),
  'XboxController',
  'drive_with_controller',
  'run_motor_with_controller',
  'controller_pair',
  'controller_value',
  'controller_pressed',
  'controller_just_pressed',
  'controller_rumble',
  'controller_power',
  // The "switch on" block's value (./switch.ts).
  'switch_value',
  // "set the line", "move … until … sees …", "follow the line", "follow the line between …" and
  // "line up on the line" (ADR 0021, ../robots/line-program.ts).
  ...Object.values(LINE_NAMES),
  // "square up on the wall" (ADR 0021, ../robots/wall-program.ts).
  ...Object.values(WALL_NAMES),
];

/** One control of the controller and what the program does with it. */
export interface ControllerControl {
  readonly control: string;
  readonly action: string;
  readonly fingers: readonly string[];
}

export interface PortUse {
  readonly port: PortName;
  readonly kind: PortDeviceKind;
  readonly blockId: string;
}

/**
 * What blocks command to move, turn or stop: the drive base, motors by port, and motors of the
 * "set up" block. Not what they only read (a motor's position) or only set a speed for.
 */
export interface Moves {
  readonly robot: boolean;
  readonly motorPorts: readonly PortName[];
  /** Their Python names, as the file of those blocks writes them. */
  readonly setUpMotors: readonly string[];
}

/**
 * What the blocks inside each "define" block move themselves, and the blocks of your own they
 * call (define blocks' ids), by the define block's id (./functions.ts).
 */
export type FunctionMoves = ReadonlyMap<string, Moves & { readonly calls: readonly string[] }>;

export interface Needs {
  /** `from <module> import <names>` lines. */
  readonly from: Map<string, Set<string>>;
  /** Plain `import <module>` lines. */
  readonly imports: Set<string>;
  hub: boolean;
  timer: boolean;
  /** Every block that uses a device by port, in generation order. */
  readonly portUses: PortUse[];
  /** Motors whose speed variable is used. */
  readonly speeds: Set<PortName>;
  /** Blocks that use the drive base. */
  readonly robotUses: string[];
  /**
   * Those of them that command it: start, drive, turn or stop it. Not a block that only changes
   * its settings (see `robotName`), which ./tasks.ts does not count as moving the robot.
   */
  readonly robotMoves: string[];
  /**
   * The motors (by port) and the drive base each block commands, in generation order: see `Moves`.
   * `robotMoves` also has "the robot is stuck", which only asks (./tasks.ts, D3).
   */
  readonly commands: (PortName | typeof ROBOT.robot)[];
  /** Every block of your own that is called, by its define block's id, in generation order. */
  readonly calls: string[];
  /** What each function's own blocks move, noted as each is made (./generator.ts). */
  readonly functionMoves: Map<string, Moves & { readonly calls: readonly string[] }>;
  /**
   * The same, whole, from the generation before this one; `null` in the first. A place of "at the
   * same time" is often made before the functions it calls, and in another tab.
   */
  readonly knownMoves: FunctionMoves | null;
  /** A place that may be cut short asked for `knownMoves` and there were none yet. */
  movesWanted: boolean;
  /** Helper functions by name, in the order first needed. */
  readonly helpers: Map<string, string>;
  /** Blocks that use the controller. */
  readonly controllerUses: string[];
  /** The controller each "use the controller" block names, with the block. */
  readonly controllerChoices: { readonly id: string; readonly blockId: string }[];
  /** What each control does in this program, for the Controller pane. */
  readonly controllerControls: ControllerControl[];
  /** Controller blocks that remember something between runs of a loop, numbered from 0. */
  controllerSlots: number;
  /**
   * The program is in several files (ADR 0013), so motor speeds and shared variables live in
   * setup.py and every file reads and changes them there: `setup.motor_a_speed`, `setup.score`.
   */
  qualifySetup: boolean;
  /** The Python name of each shared variable the program uses, by variable id (./shared.ts). */
  readonly sharedNames: Map<string, string>;
  /**
   * The colour sensor looks for the line (ADR 0021): Setup gets the line's threshold
   * (lineSetup() in ../robots/line-program.ts), which "set the line" changes.
   */
  line: boolean;
  /** A block searches for the line or a colour, so Config says how far (lineConfig()). */
  lineSearch: boolean;
  /**
   * The robot follows a line (ADR 0021, D8), so Config says how fast and how hard it steers
   * (followConfig()).
   */
  follow: boolean;
  /**
   * The robot follows the line between two colour sensors (ADR 0021, amendment of 2026-11-30),
   * so Config says how hard it steers to keep the line between them (betweenConfig()), after the
   * follower's speed it is worked out from.
   */
  between: boolean;
  /**
   * The robot lines up on a line with two colour sensors (ADR 0021, 14c), so Config says each
   * wheel's top speed and how hard it heads for the line's edge (lineUpConfig()).
   */
  lineUp: boolean;
  /**
   * The robot squares up on a wall (ADR 0021, D6), so Config says how hard the wheels push
   * (wallConfig() in ../robots/wall-program.ts).
   */
  wall: boolean;
  /** The message blocks use the hub's radio (./messages.ts): Config and Setup make it. */
  radio: boolean;
  /** Something is added to a list, so Config says how much one holds (./lists.ts). */
  lists: boolean;
  /**
   * The "Where am I" blocks (./navigator.ts, ADR 0027), by block id: the start blocks, and every
   * navigator block. With any, the navigator runs beside the program (Config, Setup, run_task).
   */
  readonly navigator: { readonly starts: string[]; readonly blocks: string[] };
  /** Problems a block found with itself while making its Python. */
  readonly blockProblems: { readonly blockId: string; readonly message: string }[];
  /**
   * Things a block should say that do not stop the program running, such as the same motor in two
   * parts of "at the same time" (ADR 0025, D3).
   */
  readonly blockWarnings: { readonly blockId: string; readonly message: string }[];
  /**
   * The program does things at the same time ("at the same time", ./tasks.ts), so its Python runs
   * with `run_task` (ADR 0025, D2; ./async-python.ts).
   */
  tasks: boolean;
}

let needs: Needs | null = null;

export function beginNeeds(knownMoves: FunctionMoves | null = null): Needs {
  needs = {
    from: new Map(),
    imports: new Set(),
    hub: false,
    timer: false,
    portUses: [],
    speeds: new Set(),
    robotUses: [],
    robotMoves: [],
    commands: [],
    calls: [],
    functionMoves: new Map(),
    knownMoves,
    movesWanted: false,
    helpers: new Map(),
    controllerUses: [],
    controllerChoices: [],
    controllerControls: [],
    controllerSlots: 0,
    qualifySetup: false,
    sharedNames: new Map(),
    line: false,
    lineSearch: false,
    follow: false,
    between: false,
    lineUp: false,
    wall: false,
    radio: false,
    lists: false,
    navigator: { starts: [], blocks: [] },
    blockProblems: [],
    blockWarnings: [],
    tasks: false,
  };
  return needs;
}

/**
 * Reports a problem with a block that makes Python (each message once per block). A message in
 * English is said in the blocks' language when the program is made (./generator.ts).
 */
export function blockProblem(block: Blockly.Block, message: string): void {
  if (!needs) return;
  const known = needs.blockProblems.some(
    (each) => each.blockId === block.id && each.message === message,
  );
  if (!known) needs.blockProblems.push({ blockId: block.id, message });
}

/** Reports something a block should say without stopping the program (each message once). */
export function blockWarning(block: Blockly.Block, message: string): void {
  if (!needs) return;
  const known = needs.blockWarnings.some(
    (each) => each.blockId === block.id && each.message === message,
  );
  if (!known) needs.blockWarnings.push({ blockId: block.id, message });
}

/** Marks the program as doing things at the same time, so it runs with `run_task`. */
export function needTasks(): void {
  if (needs) needs.tasks = true;
}

/** How long each list of what blocks use was, at a moment of generating (`usageMark`). */
export interface UsageMark {
  readonly ports: number;
  readonly robot: number;
  readonly robotMoves: number;
  readonly commands: number;
  readonly calls: number;
}

/** Where the lists of what blocks use stand now, to see what the blocks made after it use. */
export function usageMark(): UsageMark {
  return {
    ports: needs?.portUses.length ?? 0,
    robot: needs?.robotUses.length ?? 0,
    robotMoves: needs?.robotMoves.length ?? 0,
    commands: needs?.commands.length ?? 0,
    calls: needs?.calls.length ?? 0,
  };
}

/**
 * The motors (by port), those of them that were commanded (`motorMoves`: not only read, nor only
 * given a speed), whether the drive base was used, whether it was commanded (started, driven,
 * turned or stopped, not only its settings changed), and the blocks of your own called, by the
 * blocks made since `mark`.
 */
export function usedSince(mark: UsageMark): {
  readonly motorPorts: readonly PortName[];
  readonly motorMoves: readonly PortName[];
  readonly robot: boolean;
  readonly robotMoves: boolean;
  readonly calls: readonly string[];
} {
  if (!needs) return { motorPorts: [], motorMoves: [], robot: false, robotMoves: false, calls: [] };
  const motorPorts = [
    ...new Set(
      needs.portUses
        .slice(mark.ports)
        .filter((use) => use.kind === 'Motor')
        .map((use) => use.port),
    ),
  ];
  const commanded = new Set(needs.commands.slice(mark.commands));
  commanded.delete(ROBOT.robot);
  return {
    motorPorts,
    motorMoves: [...commanded] as PortName[],
    robot: needs.robotUses.length > mark.robot,
    robotMoves: needs.robotMoves.length > mark.robotMoves,
    calls: [...new Set(needs.calls.slice(mark.calls))],
  };
}

/** A block of your own is called: `id` is its define block's. */
export function noteCall(id: string): void {
  needs?.calls.push(id);
}

/** Notes what the blocks inside a define block move themselves: the blocks made since `mark`. */
export function noteFunctionMoves(
  id: string,
  mark: UsageMark,
  setUpMotors: readonly string[],
): void {
  if (!needs) return;
  const commands = new Set(needs.commands.slice(mark.commands));
  needs.functionMoves.set(id, {
    robot: commands.delete(ROBOT.robot),
    motorPorts: [...commands] as PortName[],
    setUpMotors,
    calls: usedSince(mark).calls,
  });
}

/**
 * What the blocks of your own in `calls` move, each with every block of your own it calls in its
 * turn, in any tab (one that calls itself is looked at once). In a program's first generation
 * this is not known yet: it says nothing moves and asks for a second (./generator.ts).
 */
export function movesOfCalls(calls: readonly string[]): Moves {
  const reached = new Set(calls);
  if (needs && !needs.knownMoves && reached.size > 0) needs.movesWanted = true;
  let robot = false;
  const motorPorts = new Set<PortName>();
  const setUpMotors = new Set<string>();
  // A Set gives what is added while it is gone through, so this reaches every call's calls.
  for (const id of reached) {
    const moves = needs?.knownMoves?.get(id);
    if (!moves) continue;
    robot ||= moves.robot;
    for (const port of moves.motorPorts) motorPorts.add(port);
    for (const motor of moves.setUpMotors) setUpMotors.add(motor);
    for (const call of moves.calls) reached.add(call);
  }
  return { robot, motorPorts: [...motorPorts], setUpMotors: [...setUpMotors] };
}

export function endNeeds(): void {
  needs = null;
}

export function need(module: string, name: string): void {
  if (!needs) return;
  const names = needs.from.get(module) ?? new Set<string>();
  names.add(name);
  needs.from.set(module, names);
}

export function needImport(module: string): void {
  needs?.imports.add(module);
}

export function hubName(): string {
  need('pybricks.hubs', 'PrimeHub');
  if (needs) needs.hub = true;
  return 'hub';
}

/**
 * A "Where am I" block (./navigator.ts): the navigator runs beside the program, so it runs with
 * run_task. `start` marks "keep track of where I am".
 */
export function needNavigator(blockId: string, start = false): void {
  if (!needs) return;
  needs.tasks = true;
  need('pybricks.tools', 'multitask');
  need('pybricks.tools', 'wait');
  if (!needs.navigator.blocks.includes(blockId)) needs.navigator.blocks.push(blockId);
  if (start && !needs.navigator.starts.includes(blockId)) needs.navigator.starts.push(blockId);
}

/** The hub's radio, which the message blocks use; returns its Python name. */
export function radioName(): string {
  need('pybricks.messaging', 'BLERadio');
  if (needs) needs.radio = true;
  return RADIO.radio;
}

/** Something is added to a list: Config says the most a list holds (./lists.ts). */
export function needListMax(): void {
  if (needs) needs.lists = true;
}

export function timerName(): string {
  need('pybricks.tools', 'StopWatch');
  if (needs) needs.timer = true;
  return 'timer';
}

/**
 * How a block uses a motor or the drive base: `'settings'` when it only changes a speed or other
 * setting, `'moves'` when it commands it or might, the default. A value block only reads it.
 */
export type MotionUse = 'moves' | 'settings';

const commands = (block: Blockly.Block, use: MotionUse) =>
  use === 'moves' && !block.outputConnection;

/** A device the block uses on `port`; returns its Python name. `use` is for a motor. */
export function portDeviceAt(
  block: Blockly.Block,
  port: PortName,
  kind: PortDeviceKind,
  use: MotionUse = 'moves',
): string {
  needs?.portUses.push({ port, kind, blockId: block.id });
  if (kind === 'Motor' && commands(block, use)) needs?.commands.push(port);
  return portDeviceName(kind, port);
}

/** A device the block uses by the port in its field; returns its Python name. */
export function portDevice(
  block: Blockly.Block,
  field: string,
  kind: PortDeviceKind,
  use: MotionUse = 'moves',
): string {
  return portDeviceAt(block, block.getFieldValue(field) as PortName, kind, use);
}

/** The speed variable of the motor on `port`; registers the motor too. */
export function motorSpeedAt(block: Blockly.Block, port: PortName): string {
  portDeviceAt(block, port, 'Motor', 'settings');
  needs?.speeds.add(port);
  return needs?.qualifySetup ? `${SETUP_MODULE}.${motorSpeedName(port)}` : motorSpeedName(port);
}

/** A shared variable's Python name: `score`, or `setup.score` in a program of several files. */
export function sharedVariableName(id: string): string {
  const name = needs?.sharedNames.get(id) ?? pythonGenerator.getVariableName(id);
  return needs?.qualifySetup ? `${SETUP_MODULE}.${name}` : name;
}

/** The speed variable of the motor on the block's port; registers the motor too. */
export function motorSpeed(block: Blockly.Block, field: string): string {
  return motorSpeedAt(block, block.getFieldValue(field) as PortName);
}

/**
 * The drive base; returns its Python name. `use` is `'settings'` for a block that only changes
 * its settings ("set movement speed": `DriveBase.settings()` with keywords, which starts, changes
 * and stops no move; the facts are cited in ./tasks.ts), and `'moves'` for every block that
 * commands it or might, the default.
 */
export function robotName(block: Blockly.Block, use: MotionUse = 'moves'): string {
  needs?.robotUses.push(block.id);
  if (use === 'moves') needs?.robotMoves.push(block.id);
  if (commands(block, use)) needs?.commands.push(ROBOT.robot);
  return ROBOT.robot;
}

/**
 * The program uses the line's threshold (Setup); with `search`, also how far a search for the
 * line or a colour goes (Config), so the constant is in the Config block (hub code rule 3).
 */
export function needLine(search: boolean): void {
  if (!needs) return;
  needs.line = true;
  if (search) needs.lineSearch = true;
}

/**
 * The robot follows a line (ADR 0021, D8): the line's threshold (Setup), the follower's speed and
 * steering strength (Config), and, with `search`, how far it goes looking for a crossing line.
 */
export function needFollow(search: boolean): void {
  needLine(search);
  if (needs) needs.follow = true;
}

/**
 * The robot follows the line between two colour sensors (ADR 0021, amendment of 2026-11-30):
 * everything a line follower needs (needFollow), and how hard it steers to keep the line between
 * the sensors (Config).
 */
export function needBetween(search: boolean): void {
  needFollow(search);
  if (needs) needs.between = true;
}

/**
 * The robot lines up on a line with two colour sensors (ADR 0021, 14c): the line's threshold
 * (Setup), how far it goes looking for the line, each wheel's top speed and how hard it heads for
 * the line's edge (Config).
 */
export function needLineUp(): void {
  needLine(true);
  if (needs) needs.lineUp = true;
}

/** The robot squares up on a wall (ADR 0021, D6): Config says how hard the wheels push. */
export function needWall(): void {
  if (needs) needs.wall = true;
}

/** Marks the block as using the Xbox controller. */
export function markControllerUse(block: Blockly.Block): void {
  needs?.controllerUses.push(block.id);
}

/** Records the controller a "use the controller" block names. */
export function chooseController(block: Blockly.Block, id: string): void {
  needs?.controllerChoices.push({ id, blockId: block.id });
}

/** Records what a control does, for the page's controls list (each once). */
export function addControl(control: ControllerControl): void {
  if (!needs) return;
  const known = needs.controllerControls.some(
    (each) => each.control === control.control && each.action === control.action,
  );
  if (!known) needs.controllerControls.push(control);
}

/** A number for a controller block that remembers something between runs of a loop. */
export function controllerSlot(): number {
  if (!needs) return 0;
  return needs.controllerSlots++;
}

/** Adds a helper function (once) and returns its name. */
export function helper(name: string, code: string): string {
  if (needs && !needs.helpers.has(name)) needs.helpers.set(name, code);
  return name;
}

export const variableName = (block: Blockly.Block, field: string) =>
  pythonGenerator.getVariableName(block.getFieldValue(field) as string);

export const arg = (block: Blockly.Block, input: string, fallback = '0', order = Order.NONE) =>
  pythonGenerator.valueToCode(block, input, order) || fallback;

/** A number literal, if the code is one. */
export function literal(code: string): number | null {
  return /^-?\d+(\.\d+)?$/.test(code.trim()) ? Number(code) : null;
}

/** Formats a number for Python without float noise: 0.1 * 3 → 0.3. */
export function formatNumber(value: number): string {
  return String(Number.parseFloat(value.toFixed(6)));
}

/** `-code`, folded into the literal when it is one. */
export function negated(code: string): string {
  const value = literal(code);
  return value === null ? `-(${code})` : formatNumber(-value);
}

/** `code * factor`, folded when the code is a literal. `code` must bind at least as tight as `*`. */
export function scaled(code: string, factor: number): string {
  const value = literal(code);
  return value === null ? `${code} * ${factor}` : formatNumber(value * factor);
}

/** Seconds in a block to milliseconds for `wait()` and friends. */
export function milliseconds(block: Blockly.Block, input: string, fallback = '1'): string {
  return scaled(arg(block, input, fallback, Order.MULTIPLICATIVE), 1000);
}
