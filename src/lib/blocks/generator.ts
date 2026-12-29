/**
 * Turns a block workspace into a Pybricks MicroPython program (ADR 0008, ADR 0010).
 *
 * The program always has the shape of the hub code rules in CLAUDE.md:
 * - every port is assigned once, in the Config section, and used by name (rules 3 and 4);
 * - devices are created once, in the Setup section: from the "set up" block, and, for the simple
 *   blocks, one per port they use (`motor_a`) plus the drive base;
 * - when any motor is created, the main program runs inside `try`/`finally`, and `finally` stops
 *   every motor, so Stop, an error, or the end of the program never leaves a motor running
 *   (rule 1). Stop raises SystemExit in the program, so `finally` runs (./pybricks.ts).
 *
 * A program in tabs (ADR 0013) becomes several files when a tab other than main holds functions:
 * setup.py has the Config, Setup, Shared variables and Helpers sections, every tab is a module of
 * its own, and main.py imports them and runs the Main section. A program with functions in main
 * only stays one file, with a Functions section before Main.
 *
 * With `steps` in the options (ADR 0028, step 18a), it also makes the marked copy that only the
 * simulation runs, Step by step: ./step-marks.ts, `SteppedProgram` below.
 *
 * The Pybricks calls each block produces are cited in ./pybricks.ts.
 */
import * as Blockly from 'blockly/core';
// Importing the built-in blocks also registers them.
import { loops } from 'blockly/blocks';
import { Order, pythonGenerator } from 'blockly/python';
import { blockWords } from './block-words';
import { cleanPlotLabel } from './definitions';
import { warnOfLetters } from './display-letters';
import { sentenceText } from './language';
import {
  INDENT,
  NAV,
  PORT_DEVICES,
  ROBOT,
  SIMPLE_RESERVED,
  beginNeeds,
  endNeeds,
  hubName,
  motorSpeedName,
  need,
  portDeviceName,
  timerName,
  variableName as name,
  arg,
  type ControllerControl,
  type FunctionMoves,
  type Needs,
  type PortUse,
} from './generator-context';
import {
  FUNCTION_BLOCKS,
  beginFunctionGeneration,
  collectFunctions,
  endFunctionGeneration,
  functionProblems,
  assignsName,
  registerFunctionGenerators,
  type FunctionInfo,
} from './functions';
import { functionNames, pythonOfFunction, setFunctionNames } from './function-names';
import { PythonNames } from './python-names';
import { shownName, type NamesShown, type ProgramNamesShown } from './names-shown';
import { DEVICES, PORTS, isDeviceType, type DeviceType, type PortName } from './pybricks';
import type { HardwareUse } from './hardware';
import type { RobotProfile } from '../robots/profile';
import { registerSharedGenerators, sharedProblems, usedSharedVariables } from './shared';
import { MAIN_TAB_ID, SETUP_MODULE, programTabsOf, type ProgramTab } from './tabs';
import { DEFAULT_CONTROLLER, controllerProfile, type ControllerId } from '../controller/layout';
import {
  controllerConfig,
  controllerSetup,
  registerControllerGenerators,
} from './controller-generator';
import { registerSimpleGenerators } from './simple-generator';
import { registerSwitchGenerator } from './switch';
import { beginPartNames, defineCode, registerTasksGenerator } from './tasks';
import { WHEN_BLOCK, generateWhens, runLine, whenFunction, type WhenCode } from './events';
import {
  ROBOT_A_CHANNELS,
  radioConfig,
  radioSetup,
  registerMessageGenerators,
  type RadioChannels,
} from './messages';
import { navConfig, navSensors, navSetup, registerNavigatorGenerators } from './navigator';
import { isList, listConfig, registerListGenerators } from './lists';
import { awaitCalls, loopTurns, planAsync, yieldingFunctions } from './async-python';
import {
  betweenConfig,
  followConfig,
  lineConfig,
  lineSetup,
  lineUpConfig,
} from '../robots/line-program';
import { gyroSteering } from '../robots/drive-program';
import { wallConfig } from '../robots/wall-program';
import { emptyBut, finishStepMarks, hatMark, withStepMarks, type MarkedFile } from './step-marks';
import { STEP_CALL, withoutStepMarkers } from './steps';
import { madeBy, withBlockEdges } from './block-edges';
import { readBlockLines, type BlockLines } from './block-lines';

export interface Problem {
  /** The block to mark, or `null` for a problem with the program as a whole. */
  readonly blockId: string | null;
  readonly message: string;
  /** The tab the block is in (main for a problem with the program as a whole). */
  readonly tabId: string;
}

/** A problem before the generator knows which tab its block is in. */
type DraftProblem = Omit<Problem, 'tabId'> & { readonly tabId?: string };

/** One Python file of the program. */
export interface PythonFile {
  /** `main.py`, `setup.py`, or the tab's name and `.py`. */
  readonly name: string;
  /** The module the hub imports it as: main is `__main__` (./../pybricks/mpy.ts). */
  readonly module: string;
  /** The tab it is made from; `null` for setup.py. */
  readonly tabId: string | null;
  readonly code: string;
}

export interface GeneratedProgram {
  /** main.py: the whole program when it is one file. */
  readonly code: string;
  /** Every file, main.py first. One file unless a tab other than main holds functions. */
  readonly files: readonly PythonFile[];
  /** Anything that must be fixed before the program can run. */
  readonly problems: readonly Problem[];
  /**
   * Things to know that do not stop the program running, such as the same motor in two places of
   * "at the same time" (ADR 0025, D3). The editor shows them on their blocks.
   */
  readonly warnings: readonly Problem[];
  /**
   * The program runs with `run_task` (ADR 0025, D2): it uses "at the same time" or a "when"
   * block (./events.ts), or the options asked for it (a robot in a team, ADR 0026, D4). Its
   * Python awaits (./async-python.ts).
   */
  readonly runsTasks: boolean;
  /** The program sends or hears messages (the Messages blocks, ADR 0026 D3). */
  readonly usesMessages: boolean;
  /** The program keeps track of where it is (the "Where am I" blocks, ADR 0027): `@nav` lines. */
  readonly usesNavigator: boolean;
  /**
   * Blocks that do not run because they are not attached: not under "when the program starts" in
   * main, not inside a "define" block in another tab. Blockly draws them faded (disabled; striped in the dark theme); this
   * says so in words. The program still runs.
   */
  readonly loose: readonly Problem[];
  /** Every device the program makes, by port, to compare with what the hub sees (./hardware.ts). */
  readonly hardware: readonly HardwareUse[];
  /** The program reads the Xbox controller, so the page offers its live view (ADR 0012). */
  readonly usesController: boolean;
  /** The controller it uses, when it uses one. */
  readonly controller: ControllerId | null;
  /** What each control does in this program, for the Controller pane. */
  readonly controls: readonly ControllerControl[];
  /**
   * The drive base's wheel ports, and where they and the wheel sizes came from (ADR 0016, D4);
   * the Blocks page shows them beside the Robot choice (ADR 0016, amendment of 2026-12-18).
   */
  readonly drive: ProgramDrive;
  /**
   * The devices the program's Setup section makes, by their Python names: what the hub's debug
   * copy holds still while it pauses and reads at a step (ADR 0036, src/lib/debug/copy.ts).
   */
  readonly devices: ProgramDevices;
  /**
   * The child's own name for each Python name, file by file (./names-shown.ts): what a page shows
   * for a value the run reports. The Python is not changed by it.
   */
  readonly names: ProgramNamesShown;
  /**
   * The marked copy, only with `options.steps` (ADR 0028, step 18a). Absent too if the marked
   * copy less its markers were not the plain Python (never expected: the tests hold every block
   * to it), so nothing else is ever run in its place.
   */
  readonly stepped?: SteppedProgram;
}

/**
 * The program once more, for the simulation's Step by step (ADR 0028): the same files with a
 * marker line before every statement block's code, `_mp_step(n, …)`, that notes the step as the
 * run gets there (../sim/runner.ts). Only the simulation runs it; the hub's upload refuses it
 * (../pybricks/upload.ts). Its files less their marker lines are `files`, byte for byte
 * (./steps.ts, `withoutStepMarkers`).
 *
 * A step is a block each time it runs (D2 A): a loop block at its start and at the end of each
 * round, "if" as it asks, "when the program starts" as the program starts, a "when" block each
 * time it fires, and a block of your own each time it is called. A marker carries a number,
 * never the block's id, and passes the program's own variables (`globals()` and their names) and,
 * inside a block of your own, its inputs: the values the run notes (D3 B).
 */
export interface SteppedProgram {
  /** The marked copy: the same file names as `files`; every statement block's code after a `_mp_step(n, …)` call. */
  readonly files: readonly { readonly name: string; readonly code: string }[];
  /** blocks[n] is marker n's block. */
  readonly blocks: readonly StepBlock[];
}

export interface StepBlock {
  readonly n: number;
  readonly tabId: string;
  readonly blockId: string;
  /**
   * The plain file's name (as in `files`) and the 1-based line there where the block's code
   * starts: for a hat, its function's `def` line ("when the program starts" without run_task has
   * none, so its first block's line).
   */
  readonly file: string;
  readonly line: number;
  /** What the child calls the values its marker notes (./names-shown.ts). */
  readonly names: NamesShown;
}

/** Where a drive base setting comes from: MatPilot's default, the program's robot, or a block. */
export type DriveSource = 'default' | 'robot' | 'blocks';

/** The drive base a program makes: its wheel ports, and where its settings came from. */
export interface ProgramDrive {
  readonly left: PortName;
  readonly right: PortName;
  readonly portsFrom: DriveSource;
  readonly wheelsFrom: DriveSource;
}

/** A sensor the program makes, by its Python name (`eye`, `colour_sensor_c`). */
export interface ProgramSensor {
  readonly name: string;
  /** The child's own name for it, given in “set up”; none for a sensor known by its port alone. */
  readonly own?: string;
  readonly kind: 'ColorSensor' | 'UltrasonicSensor' | 'ForceSensor';
  readonly port: PortName;
}

/** The devices a program's Setup section makes (`GeneratedProgram.devices`). */
export interface ProgramDevices {
  /** The file whose Setup section makes them: main.py, or setup.py in a program of several files. */
  readonly file: string;
  /** The program makes `hub = PrimeHub()`. */
  readonly hub: boolean;
  /** Every motor, as `finally` stops them: the drive base's two wheels included. */
  readonly motors: readonly string[];
  readonly sensors: readonly ProgramSensor[];
}

export interface GenerateOptions {
  /** The robot the program is for (ADR 0016, D4); its blocks may still set the drive base. */
  readonly robot?: RobotProfile | null;
  /**
   * Run the program with `run_task` even if it does not use "at the same time": every program of
   * a robot in a team does (ADR 0026, D4).
   */
  readonly runTask?: boolean;
  /**
   * The channels the message blocks send and hear on (ADR 0026, D3): a Learn level with two robots
   * gives each robot its own. Every other program is robot A (`ROBOT_A_CHANNELS`).
   */
  readonly radio?: RadioChannels;
  /** Also make the marked copy for Step by step (ADR 0028): `GeneratedProgram.stepped`. */
  readonly steps?: boolean;
}

export interface SetUpDevice {
  readonly blockId: string;
  readonly variableId: string;
  readonly type: DeviceType;
  /** The user's name for it, for example "left motor". */
  readonly name: string;
  readonly port: PortName;
  readonly counterclockwise: boolean;
}

/** Python names the generated program defines itself, so variables never shadow them. */
const RESERVED = [
  'hub',
  'timer',
  'wait',
  'PrimeHub',
  'Motor',
  'ColorSensor',
  'UltrasonicSensor',
  'ForceSensor',
  'Port',
  'Direction',
  'Stop',
  'Color',
  'Icon',
  'Button',
  'StopWatch',
  'math',
  'random',
  // The module every tab imports in a program of several files (ADR 0013).
  SETUP_MODULE,
  // A program that runs with run_task (ADR 0025): `async def main()`, run_task(main()) and
  // multitask(...); a variable or block of your own with one of these names would replace them.
  'main',
  'multitask',
  'run_task',
  // The marker of the copy the simulation steps through (ADR 0028): reserved in both copies
  // alike, so a variable of that name is renamed the same way in each.
  STEP_CALL,
  // The hub's debug copy's marker and devices call (ADR 0036, src/lib/debug/copy.ts), likewise.
  '_mp_dbg',
  '_mp_dbg_devices',
  ...SIMPLE_RESERVED,
];

/** Section headings, in the same style as the hand-written examples (read by ./from-python). */
export function rule(title: string): string {
  return `# --- ${title} `.padEnd(76, '-');
}

/** `then` and `wait` arguments of the motor moves, left out when they are the defaults. */
function moveOptions(block: Blockly.Block): string {
  const options: string[] = [];
  const then = block.getFieldValue('THEN') as string;
  if (then !== 'HOLD') {
    need('pybricks.parameters', 'Stop');
    options.push(`then=Stop.${then}`);
  }
  if (block.getFieldValue('WAIT') === 'FALSE') options.push('wait=False');
  return options.map((option) => `, ${option}`).join('');
}

let registered = false;

/** Registers the Python for MatPilot's blocks, and MicroPython fixes for built-in ones. */
/**
 * A block's comment as a Python comment can hold: its line breaks are `\n` only, and no other
 * control character is left. MicroPython also ends a line at a lone `\r`, and Blockly splits a
 * comment into `# ` lines at `\n` only, so a comment with `\r` in it (from a crafted file; the
 * comment box cannot type one) would put code of its own after the `#` (found by a security
 * review, 2026-12-04).
 */
export function cleanComment(text: string): string {
  return text
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f\u0085\u2028\u2029]/g, ' ');
}

const QUOTE = pythonGenerator.quote_;

/**
 * A text as a Python string, on one line: Blockly's own quote_ (PythonGenerator.quote_, blockly
 * 13.5) with every control character as an escape. Blockly leaves a carriage return as it is, which
 * ends the line for MicroPython too (`next_char` turns it into a new line), so the string was left
 * open and the program did not compile; and it writes a line break as a backslash and a line
 * break, which Python drops. ./from-python/syntax.ts reads the same escapes back.
 * https://github.com/pybricks/micropython/blob/740cbf265cda4d404fef11848e3bdf32fcd24420/py/lexer.c#L186-L193
 */
export function quoteText(text: string): string {
  return (
    QUOTE.call(pythonGenerator, text)
      // The backslash before each line break is there already.
      .replace(/\n/g, 'n')
      .replace(/\r/g, '\\r')
      .replace(/\t/g, '\\t')
      .replace(
        /[\u0000-\u001f\u007f]/g,
        (char) => `\\x${char.charCodeAt(0).toString(16).padStart(2, '0')}`,
      )
  );
}

/**
 * Blockly's own scrub_ (PythonGenerator.scrub_, the same in blockly 13.4 and 13.5), with every comment through
 * cleanComment first: a block's comment, and those of the blocks in its inputs.
 */
function scrub(
  this: typeof pythonGenerator,
  block: Blockly.Block,
  code: string,
  thisOnly = false,
): string {
  let comments = '';
  if (!block.outputConnection?.targetConnection) {
    const comment = block.getCommentText();
    if (comment) {
      const wrapped = Blockly.utils.string.wrap(cleanComment(comment), this.COMMENT_WRAP - 3);
      comments += this.prefixLines(`${wrapped}\n`, '# ');
    }
    for (const input of block.inputList) {
      if (input.type !== Blockly.inputs.inputTypes.VALUE) continue;
      const child = input.connection?.targetBlock();
      const nested = child ? this.allNestedComments(child) : '';
      if (nested) comments += this.prefixLines(cleanComment(nested), '# ');
    }
  }
  const next = thisOnly ? null : (block.nextConnection?.targetBlock() ?? null);
  return comments + code + (next ? this.blockToCode(next) : '');
}

export function registerGenerators(): void {
  if (registered) return;
  registered = true;
  const g = pythonGenerator;
  g.INDENT = INDENT;
  g.scrub_ = scrub;
  g.quote_ = quoteText;
  g.addReservedWords(RESERVED.join(','));
  g.nameDB_ = new PythonNames((g as unknown as { RESERVED_WORDS_: string }).RESERVED_WORDS_);
  const forBlock = g.forBlock;
  registerSimpleGenerators();
  registerControllerGenerators();
  registerFunctionGenerators();
  registerSharedGenerators();
  registerSwitchGenerator();
  registerTasksGenerator();
  registerMessageGenerators();
  registerNavigatorGenerators();
  registerListGenerators();

  // Set-up blocks become the Config and Setup sections (generateProgram), not statements.
  for (const type of ['mp_setup', ...Object.values(DEVICES).map((device) => device.setupBlock)]) {
    forBlock[type] = () => '';
  }
  // "when the program starts" starts the Main section; "when …" blocks become functions of their
  // own (./events.ts), made in generateTabs. Neither makes code of its own, but in the marked
  // copy each is a step where its blocks start (ADR 0028).
  forBlock['mp_program'] = (block) => hatMark(block);
  forBlock[WHEN_BLOCK] = (block) => hatMark(block);

  // Motors
  forBlock['mp_motor_run'] = (block) => `${name(block, 'MOTOR')}.run(${arg(block, 'SPEED')})\n`;
  forBlock['mp_motor_run_angle'] = (block) =>
    `${name(block, 'MOTOR')}.run_angle(${arg(block, 'SPEED')}, ${arg(block, 'ANGLE')}${moveOptions(block)})\n`;
  forBlock['mp_motor_run_target'] = (block) =>
    `${name(block, 'MOTOR')}.run_target(${arg(block, 'SPEED')}, ${arg(block, 'TARGET')}${moveOptions(block)})\n`;
  forBlock['mp_motor_run_time'] = (block) =>
    `${name(block, 'MOTOR')}.run_time(${arg(block, 'SPEED')}, ${arg(block, 'TIME')}${moveOptions(block)})\n`;
  forBlock['mp_motor_dc'] = (block) => `${name(block, 'MOTOR')}.dc(${arg(block, 'DUTY')})\n`;
  forBlock['mp_motor_stop'] = (block) =>
    `${name(block, 'MOTOR')}.${block.getFieldValue('MODE') as string}()\n`;
  forBlock['mp_motor_reset_angle'] = (block) =>
    `${name(block, 'MOTOR')}.reset_angle(${arg(block, 'ANGLE')})\n`;

  // Hub
  forBlock['mp_hub_light_on'] = (block) => {
    need('pybricks.parameters', 'Color');
    return `${hubName()}.light.on(Color.${block.getFieldValue('COLOR') as string})\n`;
  };
  forBlock['mp_hub_light_off'] = () => `${hubName()}.light.off()\n`;
  forBlock['mp_hub_display_icon'] = (block) => {
    need('pybricks.parameters', 'Icon');
    return `${hubName()}.display.icon(Icon.${block.getFieldValue('ICON') as string})\n`;
  };
  forBlock['mp_hub_display_number'] = (block) =>
    `${hubName()}.display.number(${arg(block, 'NUMBER')})\n`;
  forBlock['mp_hub_display_text'] = (block) => {
    warnOfLetters(block);
    const text = arg(block, 'TEXT', "''");
    // display.text() takes a string; a number or sensor value is converted first.
    const asText = /^['"]/.test(text) ? text : `str(${text})`;
    return `${hubName()}.display.text(${asText})\n`;
  };
  forBlock['mp_hub_display_off'] = () => `${hubName()}.display.off()\n`;
  forBlock['mp_hub_beep'] = (block) =>
    `${hubName()}.speaker.beep(${arg(block, 'FREQUENCY', '500')}, ${arg(block, 'DURATION', '100')})\n`;

  // Inputs
  const call = (code: string): [string, Order] => [code, Order.FUNCTION_CALL];
  forBlock['mp_motor_angle'] = (block) => call(`${name(block, 'MOTOR')}.angle()`);
  forBlock['mp_motor_speed'] = (block) => call(`${name(block, 'MOTOR')}.speed()`);
  forBlock['mp_color_sees'] = (block) => {
    need('pybricks.parameters', 'Color');
    return [
      `${name(block, 'SENSOR')}.color() == Color.${block.getFieldValue('COLOR') as string}`,
      Order.RELATIONAL,
    ];
  };
  forBlock['mp_color_reflection'] = (block) => call(`${name(block, 'SENSOR')}.reflection()`);
  forBlock['mp_color_ambient'] = (block) => call(`${name(block, 'SENSOR')}.ambient()`);
  forBlock['mp_ultrasonic_distance'] = (block) => call(`${name(block, 'SENSOR')}.distance()`);
  forBlock['mp_force_force'] = (block) => call(`${name(block, 'SENSOR')}.force()`);
  forBlock['mp_force_pressed'] = (block) => call(`${name(block, 'SENSOR')}.pressed()`);
  forBlock['mp_force_touched'] = (block) => call(`${name(block, 'SENSOR')}.touched()`);
  forBlock['mp_hub_button'] = (block) => {
    need('pybricks.parameters', 'Button');
    return [
      `Button.${block.getFieldValue('BUTTON') as string} in ${hubName()}.buttons.pressed()`,
      Order.RELATIONAL,
    ];
  };
  forBlock['mp_hub_tilt'] = (block) => [
    `${hubName()}.imu.tilt()[${block.getFieldValue('AXIS') as string}]`,
    Order.MEMBER,
  ];
  forBlock['mp_timer'] = () => call(`${timerName()}.time()`);
  forBlock['mp_timer_reset'] = () => `${timerName()}.reset()\n`;

  // Flow
  forBlock['mp_wait'] = (block) => {
    need('pybricks.tools', 'wait');
    return `wait(${arg(block, 'TIME')})\n`;
  };
  forBlock['mp_wait_until'] = (block) => {
    need('pybricks.tools', 'wait');
    const condition = g.valueToCode(block, 'CONDITION', Order.LOGICAL_NOT) || 'False';
    return `while not ${condition}:\n${INDENT}wait(10)\n`;
  };
  forBlock['mp_forever'] = (block) => {
    // As Blockly's own loops: in the marked copy, a step at the end of each round (ADR 0028).
    const body = g.addLoopTrap(g.statementToCode(block, 'DO'), block) || g.PASS;
    return `while True:\n${body}`;
  };
  forBlock['mp_stop_program'] = () => 'raise SystemExit\n';

  // Other
  forBlock['mp_print'] = (block) => `print(${arg(block, 'VALUE', "''")})\n`;
  forBlock['mp_plot'] = (block) =>
    `print("${cleanPlotLabel(block.getFieldValue('LABEL') as string)}:", ${arg(block, 'VALUE')})\n`;

  // Blockly's own Python for "change by" imports `numbers`, which MicroPython does not have.
  // Variables start at 0 (generateProgram), so a plain += is safe.
  forBlock['math_change'] = (block) =>
    `${name(block, 'VAR')} += ${g.valueToCode(block, 'DELTA', Order.NONE) || '0'}\n`;

  // "make a list with": the same Python as Blockly's own (blockly 13.5.0,
  // generators/python/lists.ts), made from the items the block has rather than from its saved
  // item count, which a file sets (a security review, 2026-12-22; ./upgrade.ts checks the count
  // as a program loads).
  forBlock['lists_create_with'] = (block) => {
    const items: string[] = [];
    for (let i = 0; block.getInput(`ADD${i}`); i += 1) {
      items.push(g.valueToCode(block, `ADD${i}`, Order.NONE) || 'None');
    }
    return [`[${items.join(', ')}]`, Order.ATOMIC];
  };

  // "repeat forever" is a loop, so "break out of loop" may be used inside it.
  (loops as { loopTypes?: Set<string> }).loopTypes?.add('mp_forever');
}

/** The devices in the "set up" block, in order. */
export function listSetUpDevices(workspace: Blockly.Workspace): SetUpDevice[] {
  const devices: SetUpDevice[] = [];
  for (const setup of workspace.getBlocksByType('mp_setup', true)) {
    let block = setup.getInputTargetBlock('DEVICES');
    while (block) {
      const field = block.getField('VAR');
      const variable = field instanceof Blockly.FieldVariable ? field.getVariable() : null;
      if (variable && isDeviceType(variable.getType()) && block.isEnabled()) {
        devices.push({
          blockId: block.id,
          variableId: variable.getId(),
          type: variable.getType() as DeviceType,
          name: variable.getName(),
          port: block.getFieldValue('PORT') as PortName,
          counterclockwise: block.getFieldValue('DIRECTION') === 'COUNTERCLOCKWISE',
        });
      }
      block = block.getNextBlock();
    }
  }
  return devices;
}

/** Problems with the set-up devices themselves: duplicates and shared ports. */
function setupProblems(devices: readonly SetUpDevice[]): DraftProblem[] {
  const problems: DraftProblem[] = [];
  const byVariable = new Map<string, SetUpDevice>();
  const byPort = new Map<PortName, SetUpDevice>();
  for (const device of devices) {
    const twin = byVariable.get(device.variableId);
    if (twin) {
      problems.push({
        blockId: device.blockId,
        message: sentenceText('“{name}” is set up twice. Remove one of the two set-up blocks.', {
          name: device.name,
        }),
      });
      continue;
    }
    byVariable.set(device.variableId, device);
    const other = byPort.get(device.port);
    if (other) {
      problems.push({
        blockId: device.blockId,
        message: sentenceText('Port {port} is already used by “{name}”. Choose another port.', {
          port: device.port,
          name: other.name,
        }),
      });
    } else {
      byPort.set(device.port, device);
    }
  }
  return problems;
}

/** Device blocks in the program and its functions that use a device nobody set up. */
function usageProblems(
  roots: readonly Blockly.Block[],
  devices: readonly SetUpDevice[],
): DraftProblem[] {
  const known = new Set(devices.map((device) => device.variableId));
  const problems: DraftProblem[] = [];
  for (const block of roots.flatMap((root) => root.getDescendants(false))) {
    if (!block.isEnabled()) continue;
    for (const input of block.inputList) {
      for (const field of input.fieldRow) {
        if (!(field instanceof Blockly.FieldVariable)) continue;
        const variable = field.getVariable();
        if (!variable || !isDeviceType(variable.getType()) || known.has(variable.getId())) continue;
        const label = DEVICES[variable.getType() as DeviceType].label;
        problems.push({
          blockId: block.id,
          message: sentenceText(
            '“{name}” is not set up. Add a {device} for it in the “set up” block.',
            { name: variable.getName(), device: sentenceText(label) },
          ),
        });
      }
    }
  }
  return problems;
}

/**
 * The drive base of the simple blocks: ports from the program's robot or "set movement motors",
 * sizes in mm from the robot or "set wheel size".
 */
interface Movement {
  readonly left: PortName;
  readonly right: PortName;
  readonly wheelDiameterMm: number;
  readonly axleTrackMm: number;
  /** The motor mounted turned round, so it counts counterclockwise as forward. */
  readonly mirrored: 'left' | 'right';
  /** The "set movement motors" block, if there is one. */
  readonly blockId: string | null;
  /** The "set wheel size" block, if there is one. */
  readonly wheelsBlockId?: string;
  readonly portsFrom: DriveSource;
  readonly wheelsFrom: DriveSource;
  /** The robot's name, when the robot sets something. */
  readonly robotName: string | null;
}

/** MatPilot's defaults: the bench layout's A and B; the wheels of the SPIKE Prime set. */
export const DEFAULT_MOVEMENT: Movement = {
  left: 'A',
  right: 'B',
  wheelDiameterMm: 56,
  axleTrackMm: 112,
  mirrored: 'left',
  blockId: null,
  portsFrom: 'default',
  wheelsFrom: 'default',
  robotName: null,
};

/** The drive base a robot profile describes (ADR 0016, D4). */
function robotMovement(robot: RobotProfile | null | undefined): Movement {
  if (!robot) return DEFAULT_MOVEMENT;
  return {
    left: robot.drive.left,
    right: robot.drive.right,
    wheelDiameterMm: robot.wheels.diameterMm,
    axleTrackMm: robot.wheels.trackMm,
    mirrored: robot.drive.mirrored,
    blockId: null,
    portsFrom: 'robot',
    wheelsFrom: 'robot',
    robotName: robot.name,
  };
}

/**
 * Reads "set movement motors" and "set wheel size" from the program and its functions, in every
 * tab; they apply to all of it, and override the program's robot (`base`).
 */
function movementSettings(
  roots: readonly Blockly.Block[],
  problems: DraftProblem[],
  base: Movement,
): Movement {
  let movement = base;
  let motors: Blockly.Block | null = null;
  let wheels: Blockly.Block | null = null;
  for (const block of roots.flatMap((root) => root.getDescendants(true))) {
    if (!block.isEnabled()) continue;
    if (block.type === 'mp_move_motors') {
      const ports = block.getFieldValue('PORTS') as string;
      if (!motors) {
        motors = block;
        movement = {
          ...movement,
          left: ports[0] as PortName,
          right: ports[1] as PortName,
          blockId: block.id,
          portsFrom: 'blocks',
        };
      } else if (ports !== motors.getFieldValue('PORTS')) {
        problems.push({
          blockId: block.id,
          message:
            'The movement motors are set twice, to different ports. Keep one “set movement motors” block.',
        });
      }
    } else if (block.type === 'mp_move_wheels') {
      const wheel = Number(block.getFieldValue('WHEEL'));
      const track = Number(block.getFieldValue('TRACK'));
      if (!wheels) {
        wheels = block;
        movement = {
          ...movement,
          wheelDiameterMm: wheel,
          axleTrackMm: track,
          wheelsBlockId: block.id,
          wheelsFrom: 'blocks',
        };
      } else if (
        wheel !== Number(wheels.getFieldValue('WHEEL')) ||
        track !== Number(wheels.getFieldValue('TRACK'))
      ) {
        problems.push({
          blockId: block.id,
          message:
            'The wheel size is set twice, to different sizes. Keep one “set wheel size” block.',
        });
      }
    }
  }
  return movement;
}

/**
 * Problems with the ports the simple blocks use: a port the "set up" block already uses, a drive
 * motor's port, or one port used for two kinds of device. Returns the problems and the devices to
 * create, one per port.
 */
function portProblems(
  uses: readonly PortUse[],
  devices: readonly SetUpDevice[],
  movement: Movement | null,
  robotBlockId: string | null,
): { problems: DraftProblem[]; ports: Map<PortName, PortUse> } {
  const problems: DraftProblem[] = [];
  const seen = new Set<string>();
  const add = (blockId: string | null, message: string) => {
    const key = `${blockId ?? ''}|${message}`;
    if (seen.has(key)) return;
    seen.add(key);
    problems.push({ blockId, message });
  };
  const setUp = new Map<PortName, SetUpDevice>();
  for (const device of devices) if (!setUp.has(device.port)) setUp.set(device.port, device);
  const wheels = movement
    ? new Map<PortName, string>([
        [movement.left, 'left'],
        [movement.right, 'right'],
      ])
    : new Map<PortName, string>();
  if (movement) {
    for (const [port, side] of wheels) {
      const device = setUp.get(port);
      if (device) {
        add(
          movement.blockId ?? robotBlockId,
          movement.portsFrom === 'robot'
            ? sentenceText(
                'Port {port} is set up as “{name}”, so it cannot also drive the {side} wheel of the robot “{robot}”. Change the robot’s drive motors on the Robots page, or choose another port in “set up”.',
                {
                  port,
                  name: device.name,
                  side: sentenceText(side),
                  robot: movement.robotName ?? '',
                },
              )
            : sentenceText(
                'Port {port} is set up as “{name}”, so it cannot also drive the {side} wheel. Choose other movement motors.',
                { port, name: device.name, side: sentenceText(side) },
              ),
        );
      }
    }
  }
  const ports = new Map<PortName, PortUse>();
  for (const use of uses) {
    const label = PORT_DEVICES[use.kind].label;
    const device = setUp.get(use.port);
    const side = wheels.get(use.port);
    const earlier = ports.get(use.port);
    if (device) {
      add(
        use.blockId,
        sentenceText(
          'Port {port} is set up as “{name}” in the “set up” block. Use the “{name}” blocks, or choose another port.',
          { port: use.port, name: device.name },
        ),
      );
    } else if (movement && side) {
      add(
        use.blockId,
        movement.portsFrom === 'robot'
          ? sentenceText(
              'Port {port} drives the {side} wheel of the robot “{robot}” ({left} + {right}). Choose another port for this {device}, or change the robot’s drive motors on the Robots page.',
              {
                port: use.port,
                side: sentenceText(side),
                robot: movement.robotName ?? '',
                left: movement.left,
                right: movement.right,
                device: sentenceText(label),
              },
            )
          : sentenceText(
              'Port {port} drives the robot’s {side} wheel (movement motors {left} + {right}). Choose another port for this {device}, or change “set movement motors”.',
              {
                port: use.port,
                side: sentenceText(side),
                left: movement.left,
                right: movement.right,
                device: sentenceText(label),
              },
            ),
      );
    } else if (!earlier) {
      ports.set(use.port, use);
    } else if (earlier.kind !== use.kind) {
      add(
        use.blockId,
        sentenceText(
          'Port {port} is used for a {device} in another block. One port holds one device.',
          { port: use.port, device: sentenceText(PORT_DEVICES[earlier.kind].label) },
        ),
      );
    }
  }
  return { problems, ports };
}

function importLines(needs: Needs, extra: readonly string[]): string[] {
  const plain = [
    ...new Set([
      ...extra.filter((line) => line.startsWith('import ')),
      ...[...needs.imports].map((module) => `import ${module}`),
    ]),
  ].sort();
  const pybricks = [...needs.from.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([module, names]) => `from ${module} import ${[...names].sort().join(', ')}`);
  return [...plain, ...pybricks];
}

/** `code` with its strings and comments blanked out, so only names are left to find. */
function withoutStrings(code: string): string {
  let out = '';
  let quote: string | null = null;
  for (let i = 0; i < code.length; i += 1) {
    const char = code[i]!;
    if (quote) {
      if (char === '\\') {
        i += 1;
      } else if (char === quote || char === '\n') {
        quote = null;
        out += char === '\n' ? '\n' : ' ';
      }
      continue;
    }
    if (char === '#') {
      while (i + 1 < code.length && code[i + 1] !== '\n') i += 1;
      continue;
    }
    if (char === '"' || char === "'") {
      quote = char;
      out += ' ';
      continue;
    }
    out += char;
  }
  return out;
}

/** The names `code` uses on their own (not `x.name`), outside strings and comments. */
export function namesIn(code: string): Set<string> {
  return new Set(
    [...withoutStrings(code).matchAll(/(?:^|[^\w.])([A-Za-z_]\w*)/g)].map((match) => match[1]!),
  );
}

/**
 * The names a file defines at module level: assignments outside functions (also inside a
 * module-level `try:`), and `def` names. Lines inside brackets continue the line before.
 */
export function topLevelNames(code: string): string[] {
  const names: string[] = [];
  let depth = 0;
  let inDef = false;
  for (const line of withoutStrings(code).split('\n')) {
    const trimmed = line.trim();
    if (depth === 0 && trimmed !== '') {
      const indented = /^\s/.test(line);
      if (!indented) {
        const def = /^(?:async\s+)?def\s+([A-Za-z_]\w*)/.exec(trimmed);
        inDef = def !== null;
        if (def) names.push(def[1]!);
      }
      const assign = inDef ? null : /^([A-Za-z_]\w*)\s*=(?!=)/.exec(trimmed);
      if (assign) names.push(assign[1]!);
    }
    for (const char of line) {
      if ('([{'.includes(char)) depth += 1;
      else if (')]}'.includes(char)) depth = Math.max(0, depth - 1);
    }
  }
  return [...new Set(names)];
}

/** The import lines of one file of a multi-file program, from the names it uses. */
function fileImports(
  code: string,
  needs: Needs,
  blocklyImports: readonly string[],
  setupNames: readonly string[] | null,
  tabModules: readonly string[],
): string[] {
  const names = namesIn(code);
  const usesModule = (module: string) =>
    new RegExp(`(?:^|[^\\w.])${module}\\.`).test(withoutStrings(code));
  const plain = [
    ...new Set([
      ...blocklyImports.filter((line) => line.startsWith('import ')),
      ...[...needs.imports].filter(usesModule).map((module) => `import ${module}`),
    ]),
  ].sort();
  const pybricks = [...needs.from.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([module, all]) => [module, [...all].filter((name) => names.has(name)).sort()] as const)
    .filter(([, used]) => used.length > 0)
    .map(([module, used]) => `from ${module} import ${used.join(', ')}`);
  const local: string[] = [];
  if (setupNames) {
    const used = setupNames.filter((name) => names.has(name)).sort();
    if (used.length > 0) local.push(`from ${SETUP_MODULE} import ${used.join(', ')}`);
    if (usesModule(SETUP_MODULE)) local.push(`import ${SETUP_MODULE}`);
  }
  local.push(...tabModules.map((module) => `import ${module}`));
  const outside = [...plain, ...pybricks];
  return outside.length > 0 && local.length > 0
    ? [...outside, '', ...local]
    : [...outside, ...local];
}

/** Sections of a file, each a heading and its lines; empty sections are left out. */
function joinSections(sections: readonly (readonly string[])[]): string {
  return `${sections
    .filter((section) => section.length > 0)
    .map((section) => section.join('\n'))
    .join('\n\n')}\n`;
}

/** What one tab made: its functions, its variables, and what it imports. */
interface TabCode {
  readonly tab: ProgramTab;
  readonly functions: readonly string[];
  readonly functionNames: readonly string[];
  /** `x = 0` for each variable the tab uses, and `route = []` for each list. */
  readonly variables: readonly string[];
  /** The tab's variables, its lists among them. */
  readonly variableNames: readonly string[];
  /** The child's own names for them, and for the blocks of your own (./names-shown.ts). */
  readonly names: NamesShown;
  /** The lists among them (./lists.ts). */
  readonly listNames: readonly string[];
  /** `import ...` lines Blockly's own blocks asked for. */
  readonly blocklyImports: readonly string[];
  /** Tabs whose functions it calls. */
  readonly tabImports: ReadonlySet<string>;
}

const enabledDefinitions = (tab: ProgramTab) =>
  tab.workspace.getBlocksByType(FUNCTION_BLOCKS.define, true).filter((block) => block.isEnabled());

/**
 * Generates one tab: `g.init`, then `generateMore` (the main tab's program), then its functions.
 * The tab's variables start at 0, and its lists empty. `globals` are the file's other module names a function may
 * change, so it says `global` for them: when the program is one file, the motor speeds and the
 * shared variables.
 */
function generateTab(
  tab: ProgramTab,
  functions: ReadonlyMap<string, FunctionInfo>,
  globals: readonly string[],
  generateMore: () => void = () => undefined,
): TabCode {
  const g = pythonGenerator;
  g.init(tab.workspace);
  beginPartNames();
  const used = Blockly.Variables.allUsedVarModels(tab.workspace);
  const namesOf = (variables: readonly (typeof used)[number][]) =>
    variables.map((variable) => g.getVariableName(variable.getId()));
  const listNames = namesOf(used.filter(isList));
  const numberNames = namesOf(used.filter((variable) => variable.getType() === ''));
  const variableNames = [...numberNames, ...listNames];
  const variablesShown = used
    .filter((variable) => isList(variable) || variable.getType() === '')
    .map((variable) => [g.getVariableName(variable.getId()), variable.getName()] as const);
  const imports = new Set<string>();
  beginFunctionGeneration({
    functions,
    tab,
    // A list is changed, never replaced, so no function needs `global` for one (./lists.ts).
    moduleNames: [...numberNames, ...globals],
    imports,
  });
  try {
    generateMore();
    const definitions = enabledDefinitions(tab);
    const code = definitions.map((block) => defineCode(block).trimEnd());
    const blocklyImports = Object.values(
      (g as unknown as { definitions_: Record<string, string> }).definitions_,
    ).filter((line) => line.startsWith('import '));
    imports.delete(tab.name);
    // The blocks of your own it has, and those of the tabs it uses, as it calls them.
    const functionsShown = [...functions.values()]
      .filter((info) => info.enabled && (info.tab.id === tab.id || imports.has(info.tab.name)))
      .flatMap((info) => {
        const python = pythonOfFunction(info.id)!;
        const called = `${info.tab.id === tab.id ? '' : `${info.tab.name}.`}${python.name}`;
        const inputs = info.inputs
          .map((input) => [python.inputs.get(input.id)!, input.name] as const)
          .filter(([name, own]) => name !== own)
          .map(([name, own]) => [`${name} in ${called}`, own] as const);
        return [[called, info.name] as const, ...inputs];
      });
    return {
      tab,
      functions: code,
      functionNames: definitions.map((block) => pythonOfFunction(block.id)!.name),
      variables: variableNames.map((name) => `${name} = ${listNames.includes(name) ? '[]' : '0'}`),
      variableNames,
      names: new Map([...functionsShown, ...variablesShown]),
      listNames,
      blocklyImports,
      tabImports: imports,
    };
  } finally {
    endFunctionGeneration();
  }
}

/** A variable or a list with the name of a function or a tab the same file uses. */
function nameClashes(code: TabCode, modules: readonly string[]): DraftProblem[] {
  const problems: DraftProblem[] = [];
  for (const name of code.variableNames) {
    // The variable by the name its blocks show; the function or tab is the Python name itself.
    const said = { name: shownName(name, code.names), other: name };
    const isListName = code.listNames.includes(name);
    if (code.functionNames.includes(name)) {
      problems.push({
        tabId: code.tab.id,
        blockId: null,
        message: isListName
          ? sentenceText(
              'The list “{name}” has the same name as the function “{other}”. Rename one of them.',
              said,
            )
          : sentenceText(
              'The variable “{name}” has the same name as the function “{other}”. Rename one of them.',
              said,
            ),
      });
    }
    if (modules.includes(name)) {
      problems.push({
        tabId: code.tab.id,
        blockId: null,
        message: isListName
          ? sentenceText(
              'The list “{name}” has the same name as the tab “{other}”. Rename one of them.',
              said,
            )
          : sentenceText(
              'The variable “{name}” has the same name as the tab “{other}”. Rename one of them.',
              said,
            ),
      });
    }
  }
  return problems;
}

/** Puts each problem in the tab its block is in. */
/** Blocks that start a stack and run: the program, "set up", and "define". */
const STACK_STARTS = new Set(['mp_program', 'mp_setup', WHEN_BLOCK, FUNCTION_BLOCKS.define]);

/** The words a block shows, shortened, to name it in a message. */
function blockLabel(block: Blockly.Block): string {
  const text = blockWords(block, '?');
  return text.length > 40 ? `${text.slice(0, 39).trimEnd()}…` : text;
}

/** Every stack in the tabs that is not attached, so it does not run. */
export function looseBlocks(tabs: readonly ProgramTab[]): Problem[] {
  const mainId = tabs[0]?.id;
  return tabs.flatMap((tab) =>
    tab.workspace
      .getTopBlocks(true)
      .filter((block) => !STACK_STARTS.has(block.type) && !block.isShadow())
      .map((block) => ({
        tabId: tab.id,
        blockId: block.id,
        message:
          tab.id === mainId
            ? sentenceText(
                '“{block}” is not attached to “when the program starts”, so it does not run. Drag it under, until it snaps in.',
                { block: blockLabel(block) },
              )
            : sentenceText('“{block}” is not inside a “define” block, so it does not run.', {
                block: blockLabel(block),
              }),
      })),
  );
}

/** Every device the program makes, in Setup's order: set-up devices, ports, then the wheels. */
function hardwareUses(
  tabs: readonly ProgramTab[],
  devices: readonly SetUpDevice[],
  ports: readonly PortUse[],
  movement: Movement | null,
  robotBlockId: string | null,
): HardwareUse[] {
  const mainId = tabs[0]?.id ?? 'main';
  const find = (blockId: string | null) => {
    if (!blockId) return { tabId: mainId, block: null };
    for (const tab of tabs) {
      const block = tab.workspace.getBlockById(blockId);
      if (block) return { tabId: tab.id, block };
    }
    return { tabId: mainId, block: null };
  };
  const uses: HardwareUse[] = devices.map((device) => ({
    port: device.port,
    device: device.type,
    blockId: device.blockId,
    tabId: find(device.blockId).tabId,
    what: sentenceText('“{name}” in “set up”', { name: device.name }),
  }));
  for (const use of [...ports].sort((a, b) => a.port.localeCompare(b.port))) {
    const { tabId, block } = find(use.blockId);
    uses.push({
      port: use.port,
      device: use.kind,
      blockId: use.blockId,
      tabId,
      what: block
        ? `“${blockLabel(block)}”`
        : sentenceText('a {device} block', { device: sentenceText(PORT_DEVICES[use.kind].label) }),
    });
  }
  if (movement) {
    const blockId = movement.blockId ?? robotBlockId;
    for (const [port, side] of [
      [movement.left, 'left'],
      [movement.right, 'right'],
    ] as const) {
      uses.push({
        port,
        device: 'Motor',
        blockId,
        tabId: find(blockId).tabId,
        wheel: side,
        what:
          movement.portsFrom === 'robot' && movement.robotName
            ? sentenceText('the robot “{robot}” (its {side} wheel)', {
                robot: movement.robotName,
                side: sentenceText(side),
              })
            : sentenceText('the robot’s {side} wheel', { side: sentenceText(side) }),
      });
    }
  }
  return uses;
}

function placeProblems(drafts: readonly DraftProblem[], tabs: readonly ProgramTab[]): Problem[] {
  const mainId = tabs[0]?.id ?? 'main';
  return drafts.map((draft) => ({
    blockId: draft.blockId,
    // A message written in English is said in the page's language, its blocks as they read (ADR
    // 0029, step 3, as amended 2026-12-29); one made with sentenceText already is.
    message: sentenceText(draft.message),
    tabId:
      draft.tabId ??
      (draft.blockId
        ? tabs.find((tab) => tab.workspace.getBlockById(draft.blockId!))?.id
        : undefined) ??
      mainId,
  }));
}

/**
 * Generates the program of the tab `workspace` belongs to (./tabs.ts): every tab, main first.
 * A workspace on its own is a program with one tab.
 */
export function generateProgram(
  workspace: Blockly.Workspace,
  options: GenerateOptions = {},
): GeneratedProgram {
  return generateTabs(programTabsOf(workspace), options);
}

/** Said for a program that cannot be made into Python at all: which block it is, is not known. */
const NO_PYTHON =
  'MatPilot cannot make Python from these blocks, so they cannot run. Undo the last change, or open another program.';

/**
 * What stands for a program when making its Python failed (`error`): no code but a comment, and one
 * problem, which stops it running everywhere a problem does.
 */
export function failedProgram(
  error: unknown,
  tabs: readonly ProgramTab[],
  robot?: RobotProfile | null,
): GeneratedProgram {
  console.error('The Python could not be made from the blocks.', error);
  const code = '# MatPilot could not make Python from these blocks.\n';
  const { left, right, portsFrom, wheelsFrom } = robotMovement(robot);
  return {
    code,
    files: [{ name: 'main.py', module: '__main__', tabId: tabs[0]?.id ?? MAIN_TAB_ID, code }],
    problems: placeProblems([{ blockId: null, message: NO_PYTHON }], tabs),
    warnings: [],
    runsTasks: false,
    usesMessages: false,
    usesNavigator: false,
    loose: [],
    hardware: [],
    usesController: false,
    controller: null,
    controls: [],
    drive: { left, right, portsFrom, wheelsFrom },
    devices: { file: 'main.py', hub: false, motors: [], sensors: [] },
    names: new Map(),
  };
}

/**
 * Generates a program in tabs, main first. It never throws. A program with problems still has its
 * code, so the user can see it, and the page refuses to run it until they are fixed; one the
 * generator cannot turn into Python at all is a `failedProgram`, so that no page goes on with the
 * program it had before (found by a security review, 2026-12-22).
 */
export function generateTabs(
  tabs: readonly ProgramTab[],
  options: GenerateOptions = {},
): GeneratedProgram {
  try {
    return generateWhole(tabs, options);
  } catch (error) {
    return failedProgram(error, tabs, options.robot);
  }
}

function generateWhole(tabs: readonly ProgramTab[], options: GenerateOptions): GeneratedProgram {
  let plain = generateOnce(tabs, options, null);
  // A place of "at the same time" that may be cut short stops the motors of the blocks of your
  // own it calls (./tasks.ts). What those move is known once every tab is made, so such a program
  // is made again, knowing it.
  const moves = plain.movesWanted ? plain.functionMoves : null;
  if (moves) plain = generateOnce(tabs, options, moves);
  if (!options.steps) return plain.program;
  const stepped = steppedCopy(tabs, options, plain.program, moves);
  return stepped ? { ...plain.program, stepped } : plain.program;
}

/**
 * The marked copy (ADR 0028, step 18a): the program made again with the markers on, numbered and
 * given what they note, and checked to be the plain program less its markers.
 */
function steppedCopy(
  tabs: readonly ProgramTab[],
  options: GenerateOptions,
  plain: GeneratedProgram,
  moves: FunctionMoves | null,
): SteppedProgram | undefined {
  const { made, marks } = withStepMarks(tabs, () => generateOnce(tabs, options, moves));
  const files: MarkedFile[] = made.program.files.map((file) => ({
    name: file.name,
    code: file.code,
    variables: made.variables.get(file.name) ?? [],
    names: plain.names.get(file.name) ?? new Map<string, string>(),
  }));
  const finished = finishStepMarks(files, marks);
  const same =
    finished.files.length === plain.files.length &&
    finished.files.every(
      (file, i) =>
        file.name === plain.files[i]!.name &&
        withoutStepMarkers(file.code) === plain.files[i]!.code,
    );
  return same ? finished : undefined;
}

/**
 * Which lines of a program's Python each of its blocks made (ADR 0045), from one more generation
 * of the same blocks (./block-edges.ts). `program` is the one shown: null when the blocks are no
 * longer its blocks, or when it could not be made. Without a program to compare with (a help
 * card's example, ./help/example.ts) the lines are the copy's own.
 */
export function blockLinesOf(
  tabs: readonly ProgramTab[],
  options: GenerateOptions,
  program: GeneratedProgram | null,
): BlockLines | null {
  // Before this copy's own `scrub_` stands in for the generator's.
  registerGenerators();
  try {
    const copy = (moves: FunctionMoves | null) =>
      withBlockEdges(tabs, () => generateOnce(tabs, options, moves));
    let edged = copy(null);
    // As `generateWhole`: made again once what the blocks of your own move is known.
    if (edged.made.movesWanted) edged = copy(edged.made.functionMoves);
    return readBlockLines(
      edged.made.program.files,
      edged.places,
      edged.values,
      program?.files ?? null,
    );
  } catch (error) {
    console.warn('The lines of the blocks could not be worked out.', error);
    return null;
  }
}

/** What one generation made. */
interface Generation {
  readonly program: GeneratedProgram;
  /** By file, the variables its code sees (for the markers). */
  readonly variables: ReadonlyMap<string, string[]>;
  /** What each "define" block moves, and whether a block asked for it before it was known. */
  readonly functionMoves: FunctionMoves;
  readonly movesWanted: boolean;
}

/** One generation; `knownMoves` is the `functionMoves` of the one before, if there was one. */
function generateOnce(
  tabs: readonly ProgramTab[],
  options: GenerateOptions,
  knownMoves: FunctionMoves | null,
): Generation {
  registerGenerators();
  const g = pythonGenerator;
  const problems: DraftProblem[] = [];
  const needs = beginNeeds(knownMoves);
  const main = tabs[0];
  if (!main) throw new Error('A program has at least the main tab.');
  const others = tabs.slice(1);
  try {
    const functions = collectFunctions(tabs);
    setFunctionNames(functionNames(tabs));
    // Tabs with functions become modules; with none, the program stays one file.
    const moduleTabs = others.filter((tab) => enabledDefinitions(tab).length > 0);
    const multi = moduleTabs.length > 0;
    needs.qualifySetup = multi;

    // Shared variables: named once, in main's names (./shared.ts).
    const shared = usedSharedVariables(tabs);
    g.init(main.workspace);
    for (const variable of shared) {
      needs.sharedNames.set(
        variable.id,
        main.workspace.getVariableMap().getVariableById(variable.id)
          ? g.getVariableName(variable.id)
          : g.nameDB_!.getDistinctName(variable.name, Blockly.Names.NameType.VARIABLE),
      );
    }
    const sharedLines = [...needs.sharedNames.values()].map((name) => `${name} = 0`);
    const globals = multi ? [] : [...PORTS.map(motorSpeedName), ...needs.sharedNames.values()];

    // Blocks that belong in main only.
    for (const tab of others) {
      for (const block of tab.workspace.getBlocksByType('mp_program', false)) {
        problems.push({
          tabId: tab.id,
          blockId: block.id,
          message: '“when the program starts” belongs in the main tab. Delete this one.',
        });
      }
      for (const block of tab.workspace.getBlocksByType(WHEN_BLOCK, false)) {
        problems.push({
          tabId: tab.id,
          blockId: block.id,
          message: '“when …” blocks belong in the main tab, beside “when the program starts”.',
        });
      }
      for (const block of tab.workspace.getBlocksByType('mp_setup', false)) {
        problems.push({
          tabId: tab.id,
          blockId: block.id,
          message:
            'The “set up” block belongs in the main tab. Every tab can use the devices set up there.',
        });
      }
    }

    // --- main: the program, its functions, and the set-up devices' names --------------------
    const programs = main.workspace.getBlocksByType('mp_program', true);
    const setups = main.workspace.getBlocksByType('mp_setup', true);
    if (programs.length === 0) {
      problems.push({ blockId: null, message: 'Add a “when the program starts” block.' });
    }
    for (const extra of programs.slice(1)) {
      problems.push({
        blockId: extra.id,
        message: 'Use only one “when the program starts” block.',
      });
    }
    for (const extra of setups.slice(1)) {
      problems.push({ blockId: extra.id, message: 'Use only one “set up” block.' });
    }

    const devices = listSetUpDevices(main.workspace);
    problems.push(...setupProblems(devices));
    const unique = devices.filter(
      (device, index) => devices.findIndex((d) => d.variableId === device.variableId) === index,
    );
    const program = programs[0];
    // "when …" blocks (ADR 0025, D1 C) run beside the program, in the main tab.
    const whenHats = main.workspace
      .getBlocksByType(WHEN_BLOCK, true)
      .filter((block) => block.isEnabled());
    // The program and every function, in every tab: what the program may run.
    const roots = [
      ...(program ? [program] : []),
      ...whenHats,
      ...tabs.flatMap((tab) => enabledDefinitions(tab)),
    ];
    problems.push(...usageProblems(roots, devices));
    const movement = movementSettings(roots, problems, robotMovement(options.robot));
    let body = '';
    let whens: WhenCode[] = [];
    const deviceNames = new Map<string, string>();
    const mainCode = generateTab(main, functions, globals, () => {
      if (program) body = g.blockToCode(program) as string;
      whens = generateWhens(whenHats);
      if (program && whens.length > 0 && emptyBut(body)) {
        needs.blockWarnings.push({
          blockId: program.id,
          message:
            'The program ends as soon as it starts, so the “when” blocks never get a turn. Put the blocks that run, or a “repeat forever”, under “when the program starts”.',
        });
      }
      for (const device of unique) {
        deviceNames.set(device.variableId, g.getVariableName(device.variableId));
      }
    });
    const tabCodes = moduleTabs.map((tab) => generateTab(tab, functions, globals));
    problems.push(...functionProblems(tabs, functions));
    problems.push(...sharedProblems(tabs, functions, needs.sharedNames));

    // The navigator (ADR 0027): the robot's colour sensors that look down, which see the lines.
    const navigating = needs.navigator.blocks.length > 0;
    const navSensorsUsed = navigating
      ? navSensors(options.robot).map((sensor) => ({
          device: portDeviceName('ColorSensor', sensor.port),
          port: sensor.port,
          aheadMm: sensor.xMm,
          leftMm: sensor.yMm,
        }))
      : [];
    if (navigating) {
      const first = needs.navigator.starts[0] ?? needs.navigator.blocks[0]!;
      for (const sensor of navSensorsUsed) {
        needs.portUses.push({ port: sensor.port, kind: 'ColorSensor', blockId: first });
      }
      if (needs.navigator.starts.length === 0) {
        problems.push({
          blockId: first,
          message:
            'Put “keep track of where I am” at the start of the program: the robot needs to know where it starts.',
        });
      } else if (navSensorsUsed.length === 0) {
        needs.blockWarnings.push({
          blockId: first,
          message: options.robot
            ? sentenceText(
                'The robot “{robot}” has no colour sensor that looks down, so it keeps track without the lines.',
                { robot: options.robot.name },
              )
            : 'The program has no robot (the Robots page), so it does not know where its colour sensors are: it keeps track without the lines.',
        });
      }
    }

    const robot = needs.robotUses.length > 0;
    const ports = portProblems(
      needs.portUses,
      devices,
      robot ? movement : null,
      needs.robotUses[0] ?? null,
    );
    problems.push(...ports.problems);
    problems.push(...needs.blockProblems);

    const config: string[] = [];
    const setup: string[] = [];
    // The lines a block puts in Config and Setup are its own (./block-edges.ts, ADR 0045).
    const blockOf = (id: string | null | undefined) =>
      id ? tabs.map((tab) => tab.workspace.getBlockById(id)).find((block) => block) : null;
    const motors: string[] = [];
    const sensors: ProgramSensor[] = [];
    if (needs.hub) setup.push('hub = PrimeHub()');
    for (const device of unique) {
      const python = deviceNames.get(device.variableId) ?? g.getVariableName(device.variableId);
      const constant = `${python.toUpperCase()}_PORT`;
      const { pythonClass } = DEVICES[device.type];
      const block = blockOf(device.blockId);
      const makers = [block?.getSurroundParent(), block];
      if (device.type !== 'Motor') {
        sensors.push({ name: python, own: device.name, kind: device.type, port: device.port });
      }
      need('pybricks.parameters', 'Port');
      need('pybricks.pupdevices', pythonClass);
      config.push(...madeBy(makers, [`${constant} = Port.${device.port}`]));
      if (device.type === 'Motor' && device.counterclockwise) {
        need('pybricks.parameters', 'Direction');
        setup.push(
          ...madeBy(makers, [
            `${python} = ${pythonClass}(${constant}, positive_direction=Direction.COUNTERCLOCKWISE)`,
          ]),
        );
      } else {
        setup.push(...madeBy(makers, [`${python} = ${pythonClass}(${constant})`]));
      }
      if (device.type === 'Motor') motors.push(python);
    }

    // The simple blocks' devices, one per port, in port order.
    for (const use of [...ports.ports.values()].sort((a, b) => a.port.localeCompare(b.port))) {
      const python = portDeviceName(use.kind, use.port);
      const constant = `${python.toUpperCase()}_PORT`;
      const { pythonClass } = PORT_DEVICES[use.kind];
      need('pybricks.parameters', 'Port');
      need('pybricks.pupdevices', pythonClass);
      config.push(`${constant} = Port.${use.port}`);
      setup.push(`${python} = ${pythonClass}(${constant})`);
      if (use.kind !== 'Motor') sensors.push({ name: python, kind: use.kind, port: use.port });
      if (use.kind === 'Motor') {
        motors.push(python);
        // Until "set motor speed" runs, half the motor's top speed (degrees per second).
        if (needs.speeds.has(use.port)) {
          setup.push(`${motorSpeedName(use.port)} = ${python}.control.limits()[0] * 50 // 100`);
        }
      }
    }

    // The drive base. One motor is mounted mirrored (the left one, unless the program's robot says
    // otherwise), so it counts counterclockwise as forward.
    if (robot) {
      need('pybricks.parameters', 'Port');
      need('pybricks.parameters', 'Direction');
      need('pybricks.pupdevices', 'Motor');
      need('pybricks.robotics', 'DriveBase');
      if (movement.portsFrom === 'robot' || movement.wheelsFrom === 'robot') {
        config.push(`# The robot “${movement.robotName}” (the Robots page).`);
      }
      config.push(
        ...madeBy(
          [blockOf(movement.blockId)],
          [
            `${ROBOT.leftPort} = Port.${movement.left}`,
            `${ROBOT.rightPort} = Port.${movement.right}`,
          ],
        ),
        ...madeBy(
          [blockOf(movement.wheelsBlockId)],
          [
            `${ROBOT.wheelDiameter} = ${movement.wheelDiameterMm}`,
            `${ROBOT.axleTrack} = ${movement.axleTrackMm}`,
          ],
        ),
      );
      setup.push(
        movement.mirrored === 'left'
          ? `${ROBOT.left} = Motor(${ROBOT.leftPort}, positive_direction=Direction.COUNTERCLOCKWISE)`
          : `${ROBOT.left} = Motor(${ROBOT.leftPort})`,
        movement.mirrored === 'right'
          ? `${ROBOT.right} = Motor(${ROBOT.rightPort}, positive_direction=Direction.COUNTERCLOCKWISE)`
          : `${ROBOT.right} = Motor(${ROBOT.rightPort})`,
        `${ROBOT.robot} = DriveBase(${ROBOT.left}, ${ROBOT.right}, ${ROBOT.wheelDiameter}, ${ROBOT.axleTrack})`,
        ...gyroSteering(options.robot, ROBOT.robot),
      );
      motors.push(ROBOT.left, ROBOT.right);
    }
    // The line the colour sensor looks for (ADR 0021): how far a search goes, how fast the robot
    // follows a line and how hard it steers (with one sensor on its edge, or with the line between
    // two), how fast each wheel lines up on it and how hard it heads for the edge, and the line's
    // threshold until "set the line" changes it; and how hard the wheels push against a wall. In
    // a program of several files they live in setup.py with the helpers that use them.
    if (needs.lineSearch) config.push(lineConfig());
    if (needs.follow) config.push(...followConfig());
    // After the follower's speed, which BETWEEN_GAIN is worked out from.
    if (needs.between) config.push(betweenConfig());
    if (needs.lineUp) config.push(...lineUpConfig());
    if (needs.wall) config.push(wallConfig());
    if (needs.line) setup.push(...lineSetup());
    if (needs.timer) setup.push('timer = StopWatch()');
    // The radio (the Messages blocks): its channels in Config, made in Setup, before run_task.
    if (needs.radio) {
      config.push(...radioConfig(options.radio ?? ROBOT_A_CHANNELS));
      setup.push(radioSetup());
    }
    // Lists (the Lists blocks): the most one holds.
    if (needs.lists) config.push(...listConfig());
    // The navigator: its constants in Config; in Setup, after the devices, what it watches.
    if (navigating) {
      config.push(...navConfig());
      setup.push(...navSetup(navSensorsUsed));
    }
    // The controller last: if it is not found, nothing has moved yet (ADR 0012).
    const usesController = needs.controllerUses.length > 0;
    const chosen = needs.controllerChoices[0]?.id ?? DEFAULT_CONTROLLER;
    for (const other of needs.controllerChoices.slice(1)) {
      if (other.id !== chosen) {
        problems.push({
          blockId: other.blockId,
          message: sentenceText(
            'The program uses the {controller} controller in another “use the controller” block. Use one controller.',
            { controller: controllerProfile(chosen).short },
          ),
        });
      }
    }
    if (usesController) {
      // “use the controller” makes them, where there is one; else every controller block does.
      const maker = [blockOf(needs.controllerChoices[0]?.blockId)];
      config.push(...madeBy(maker, controllerConfig()));
      setup.push(...madeBy(maker, controllerSetup()));
    }

    // A function may not share a name with a set-up device either.
    for (const info of functions.values()) {
      if (info.enabled && [...deviceNames.values()].includes(pythonOfFunction(info.id)!.name)) {
        problems.push({
          tabId: info.tab.id,
          blockId: info.id,
          message: sentenceText(
            '“{name}” is also the name of a device in the “set up” block. Rename the function.',
            { name: info.name },
          ),
        });
      }
    }

    // A program that does things at the same time runs with run_task (ADR 0025, D2): its
    // helpers, functions and main program await, and main becomes `async def main()`.
    const runsTasks = needs.tasks || options.runTask === true;
    let helpers = [...needs.helpers.values()];
    let mainTab = mainCode;
    let otherTabs = tabCodes;
    if (runsTasks) {
      // Main's program is always async; its places (`async def part_1`) are not functions.
      const plan = planAsync(
        [...helpers, ...mainCode.functions, ...tabCodes.flatMap((code) => code.functions)],
        moduleTabs.map((tab) => tab.name),
      );
      const awaited = (code: string) => awaitCalls(code, plan);
      helpers = helpers.map(awaited);
      mainTab = { ...mainCode, functions: mainCode.functions.map(awaited) };
      otherTabs = tabCodes.map((code) => ({ ...code, functions: code.functions.map(awaited) }));
      body = awaited(body);
      const yielding = yieldingFunctions(
        [...helpers, ...mainTab.functions, ...otherTabs.flatMap((code) => code.functions)],
        plan,
      );
      let turns = false;
      const turned = (code: string) => {
        const result = loopTurns(code, yielding, plan);
        turns ||= result.added;
        return result.code;
      };
      helpers = helpers.map(turned);
      mainTab = { ...mainTab, functions: mainTab.functions.map(turned) };
      otherTabs = otherTabs.map((code) => ({ ...code, functions: code.functions.map(turned) }));
      body = turned(body);
      // A "when" block's question and blocks await too; its own waiting loops always give a turn.
      whens = whens.map((when) => ({
        ...when,
        condition: awaited(when.condition),
        body: turned(awaited(when.body)),
      }));
      if (turns || /(?:^|[^\w.])wait\(/.test(body)) need('pybricks.tools', 'wait');
      need('pybricks.tools', 'run_task');
    }

    // Nothing under "when the program starts": `pass` (after its marker, in the marked copy).
    const main_ = emptyBut(body) ? `${body}pass` : body.trimEnd();
    const stops = [
      ...(robot ? [`${INDENT}${ROBOT.robot}.stop()`] : []),
      ...motors.map((motor) => `${INDENT}${motor}.stop()`),
    ];
    // In a program that runs with run_task, `main()` changes module-level names with `global`.
    const mainGlobals = [...mainTab.variableNames, ...globals].filter((each) =>
      assignsName(main_, each),
    );
    // Each "when" block is a function of its own, after main(), with `global` the same way.
    const whenLines = whens.flatMap((when) => [
      ...madeBy(
        [blockOf(when.blockId)],
        [
          whenFunction(
            when,
            [...mainTab.variableNames, ...globals].filter((each) => assignsName(when.body, each)),
          ),
        ],
      ),
      '',
      '',
    ]);
    const program_ = runsTasks
      ? [
          ...madeBy(
            [program],
            [
              'async def main():',
              ...(mainGlobals.length > 0 ? [`${INDENT}global ${mainGlobals.join(', ')}`] : []),
              g.prefixLines(main_, INDENT),
            ],
          ),
          '',
          '',
          ...whenLines,
        ]
      : [];
    // The navigator runs beside the program, as a "when" block does (ADR 0027).
    const run = runsTasks
      ? runLine([...(navigating ? [{ name: NAV.task }] : []), ...whens])
      : main_;
    const mainLines = [
      ...program_,
      ...madeBy(
        [program],
        motors.length > 0 ? ['try:', g.prefixLines(run, INDENT), 'finally:', ...stops] : [run],
      ),
    ];
    const configSection = config.length > 0 ? [rule('Config'), ...config] : [];
    const helperSection = helpers.length > 0 ? [rule('Helpers'), helpers.join('\n\n\n')] : [];
    const functionSection = (code: TabCode) =>
      code.functions.length > 0 ? [rule('Functions'), code.functions.join('\n\n\n')] : [];

    const files: PythonFile[] = [];
    // The program's own variables each file's code sees, as it writes them (for the markers).
    const variables = new Map<string, string[]>();
    const sharedNames = [...needs.sharedNames.values()];
    // What the child calls each of them (./names-shown.ts).
    const names = new Map<string, NamesShown>();
    const sharedShown = (prefix = '') =>
      shared.map(
        (variable) => [`${prefix}${needs.sharedNames.get(variable.id)!}`, variable.name] as const,
      );
    const devicesShown = unique.map(
      (device) => [deviceNames.get(device.variableId)!, device.name] as const,
    );
    const moduleNames = moduleTabs.map((tab) => tab.name);
    // The places of "at the same time" have a blank line between them; inside a block that line
    // gets the block's indent, which a program that runs with run_task drops.
    const tidy = (code: string) => (runsTasks ? code.replace(/^[ \t]+$/gm, '') : code);
    if (!multi) {
      // One file, as before tabs: Config, Setup (with the variables), Helpers, Functions, Main.
      setup.push(...mainTab.variables, ...sharedLines);
      const code = joinSections([
        ['# Generated by MatPilot from blocks.', ...importLines(needs, mainTab.blocklyImports)],
        configSection,
        setup.length > 0 ? [rule('Setup'), ...setup] : [],
        helperSection,
        functionSection(mainTab),
        [rule('Main'), ...mainLines],
      ]);
      files.push({ name: 'main.py', module: '__main__', tabId: main.id, code: tidy(code) });
      variables.set('main.py', [...mainTab.variableNames, ...sharedNames]);
      names.set('main.py', new Map([...devicesShown, ...sharedShown(), ...mainTab.names]));
      problems.push(...nameClashes(mainTab, []));
    } else {
      // setup.py: what every tab uses.
      const setupBody = joinSections([
        configSection,
        setup.length > 0 ? [rule('Setup'), ...setup] : [],
        sharedLines.length > 0 ? [rule('Shared variables'), ...sharedLines] : [],
        helperSection,
      ]);
      const setupNames = topLevelNames(setupBody);
      const setupFile: PythonFile = {
        name: `${SETUP_MODULE}.py`,
        module: SETUP_MODULE,
        tabId: null,
        code: joinSections([
          [
            sharedLines.length > 0
              ? '# Generated by MatPilot from blocks: the ports, devices, helpers and shared variables every tab uses.'
              : '# Generated by MatPilot from blocks: the ports, devices and helpers every tab uses.',
            ...fileImports(setupBody, needs, [], null, []),
          ],
          [setupBody.trimEnd()],
        ]),
      };

      const tabFile = (code: TabCode, isMain: boolean): string => {
        const bodyText = joinSections([
          code.variables.length > 0 ? [rule('Variables'), ...code.variables] : [],
          functionSection(code),
          isMain ? [rule('Main'), ...mainLines] : [],
        ]);
        // Main imports every tab with functions; a tab imports the tabs it uses.
        const tabImports = isMain
          ? moduleNames
          : moduleNames.filter((name) => code.tabImports.has(name));
        const header = isMain
          ? '# Generated by MatPilot from blocks: the main tab, where the program starts.'
          : `# Generated by MatPilot from blocks: the tab “${code.tab.name}”.`;
        return joinSections([
          [header, ...fileImports(bodyText, needs, code.blocklyImports, setupNames, tabImports)],
          [bodyText.trimEnd()],
        ]);
      };
      // main.py first: the hub runs the first module (../pybricks/mpy.ts).
      files.push({
        name: 'main.py',
        module: '__main__',
        tabId: main.id,
        code: tidy(tabFile(mainTab, true)),
      });
      // Shared variables live in setup.py, and every file uses them as `setup.score`.
      const inSetup = sharedNames.map((each) => `${SETUP_MODULE}.${each}`);
      const inSetupShown = sharedShown(`${SETUP_MODULE}.`);
      variables.set('main.py', [...mainTab.variableNames, ...inSetup]);
      names.set('main.py', new Map([...inSetupShown, ...mainTab.names]));
      problems.push(...nameClashes(mainTab, moduleNames));
      for (const code of otherTabs) {
        files.push({
          name: `${code.tab.name}.py`,
          module: code.tab.name,
          tabId: code.tab.id,
          code: tidy(tabFile(code, false)),
        });
        variables.set(`${code.tab.name}.py`, [...code.variableNames, ...inSetup]);
        names.set(`${code.tab.name}.py`, new Map([...inSetupShown, ...code.names]));
        problems.push(...nameClashes(code, moduleNames));
      }
      // A program with no ports, devices, helpers or shared variables needs no setup.py.
      if (setupBody.trim() !== '') files.push({ ...setupFile, code: tidy(setupFile.code) });
      names.set(setupFile.name, new Map([...devicesShown, ...sharedShown()]));
    }

    const controls = usesController
      ? [
          ...needs.controllerControls,
          { control: 'Menu ☰', action: 'stops the program', fingers: ['right thumb'] },
        ]
      : [];
    const generated: GeneratedProgram = {
      code: files[0]!.code,
      files,
      problems: placeProblems(problems, tabs),
      warnings: placeProblems(needs.blockWarnings, tabs),
      runsTasks,
      usesMessages: needs.radio,
      usesNavigator: needs.navigator.blocks.length > 0,
      loose: looseBlocks(tabs),
      hardware: hardwareUses(
        tabs,
        unique,
        [...ports.ports.values()],
        robot ? movement : null,
        needs.robotUses[0] ?? null,
      ),
      usesController,
      controller: usesController ? controllerProfile(chosen).id : null,
      controls,
      drive: {
        left: movement.left,
        right: movement.right,
        portsFrom: movement.portsFrom,
        wheelsFrom: movement.wheelsFrom,
      },
      devices: {
        file: multi ? `${SETUP_MODULE}.py` : 'main.py',
        hub: setup.includes('hub = PrimeHub()'),
        motors: [...motors],
        sensors,
      },
      names,
    };
    return {
      program: generated,
      variables,
      functionMoves: needs.functionMoves,
      movesWanted: needs.movesWanted,
    };
  } finally {
    setFunctionNames(null);
    endNeeds();
  }
}
