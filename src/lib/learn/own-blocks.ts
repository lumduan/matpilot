/**
 * The blocks a made level may offer (ADR 0023 D3): the course's blocks, in groups, each with an
 * id a level file names. A file never carries a toolbox of its own, so a level from someone else
 * cannot put an unknown block in the editor; the block types its programs may hold come from here.
 */
import type { FlyoutItem } from '../blocks/toolbox';
import {
  atOnce,
  call,
  changeVariable,
  clawTo,
  clawZero,
  closeClaw,
  colour,
  colourIs,
  colourSeen,
  compare,
  controllerDrive,
  controllerMotor,
  followBetweenUntil,
  forever,
  followLine,
  ifElse,
  lightOff,
  lightOn,
  lineUp,
  move,
  moveUntil,
  number,
  offer,
  openClaw,
  repeat,
  repeatUntil,
  setNumber,
  squareWall,
  startMoving,
  stopMoving,
  stopProgram,
  turn,
  variable,
  wait,
  waitUntil,
  when,
  navStart,
  navLine,
  driveTo,
  faceTo,
  whereAmI,
  addToList,
  clearList,
  forEachIn,
  howManyIn,
  itemOf,
  setItemOf,
  takeOut,
} from './blocks';
import { DEFAULT_LIST_NAME, LIST_VARIABLE_TYPE } from '../blocks/names';
import { FUNCTION_NAME } from './own-names';
import { DEFINE_BLOCK, PROGRAM_BLOCK, type BlockState, type WorkspaceState } from './program';

export type OwnBlockGroup =
  | 'drive'
  | 'repeat'
  | 'sensors'
  | 'lines'
  | 'walls'
  | 'claw'
  | 'data'
  | 'functions'
  | 'together'
  | 'events'
  | 'navigator'
  | 'controller';

export const OWN_BLOCK_GROUPS: readonly (readonly [OwnBlockGroup, string])[] = [
  ['drive', 'Drive'],
  ['repeat', 'Repeat'],
  ['sensors', 'Sensors and decisions'],
  ['lines', 'Lines'],
  ['walls', 'Walls'],
  ['claw', 'Claw'],
  ['data', 'Variables and numbers'],
  ['functions', 'Blocks of your own'],
  ['together', 'Two things at once'],
  ['events', 'When something happens'],
  ['navigator', 'Where am I'],
  ['controller', 'The controller'],
];

export interface OwnBlock {
  readonly id: string;
  readonly group: OwnBlockGroup;
  /** How the maker's list names it. */
  readonly label: string;
  /**
   * The toolbox's blocks for it: the variable blocks need the level's variables, and the calls of
   * blocks of your own their names (D15).
   */
  readonly items: (
    variables: readonly string[],
    functions: readonly string[],
  ) => readonly FlyoutItem[];
  /** For a "use a … block" goal: its type, and its name in a child's words. */
  readonly uses?: { readonly type: string; readonly name: string };
}

const one = (block: BlockState) => (): readonly FlyoutItem[] => [offer(block)];

export const OWN_BLOCKS: readonly OwnBlock[] = [
  {
    id: 'move',
    group: 'drive',
    label: 'move forward for … mm',
    items: one(move(100)),
    uses: { type: 'mp_move', name: 'move' },
  },
  {
    id: 'turn',
    group: 'drive',
    label: 'turn … °',
    items: one(turn(90)),
    uses: { type: 'mp_move_turn', name: 'turn' },
  },
  {
    id: 'wait',
    group: 'drive',
    label: 'wait … seconds',
    items: one(wait(1)),
    uses: { type: 'mp_wait_seconds', name: 'wait' },
  },
  {
    id: 'repeat',
    group: 'repeat',
    label: 'repeat … times',
    items: one(repeat(4)),
    uses: { type: 'controls_repeat_ext', name: 'repeat' },
  },
  {
    id: 'repeat-until',
    group: 'repeat',
    label: 'repeat until …',
    items: one(repeatUntil()),
    uses: { type: 'controls_whileUntil', name: 'repeat until' },
  },
  {
    id: 'move-until',
    group: 'sensors',
    label: 'move forward until the colour sensor sees …',
    items: one(moveUntil('LINE')),
    uses: { type: 'mp_move_until', name: 'move until' },
  },
  {
    id: 'colour-is',
    group: 'sensors',
    label: 'colour sensor sees …?',
    items: one(colourIs('BLUE')),
    uses: { type: 'mp_sensor_color_is', name: 'colour sensor sees' },
  },
  {
    id: 'if-else',
    group: 'sensors',
    label: 'if … do … else …',
    items: one(ifElse()),
    uses: { type: 'controls_if', name: 'if' },
  },
  {
    id: 'colour-seen',
    group: 'sensors',
    label: 'the colour the sensor sees, and a colour',
    items: () => [offer(colourSeen()), offer(colour('BLUE'))],
  },
  {
    id: 'follow-until',
    group: 'lines',
    label: 'follow the line until both sensors see a crossing',
    items: one(followBetweenUntil()),
    uses: { type: 'mp_follow_between_until', name: 'follow the line' },
  },
  {
    id: 'follow-for',
    group: 'lines',
    label: 'follow the line with one sensor for … mm',
    items: one(followLine(200)),
    uses: { type: 'mp_follow_line', name: 'follow the line for' },
  },
  {
    id: 'line-up',
    group: 'lines',
    label: 'line up on the line',
    items: one(lineUp()),
    uses: { type: 'mp_line_up', name: 'line up' },
  },
  {
    id: 'square-wall',
    group: 'walls',
    label: 'square up on the wall',
    items: one(squareWall()),
    uses: { type: 'mp_square_wall', name: 'square up on the wall' },
  },
  {
    id: 'claw-close',
    group: 'claw',
    label: 'close the claw until it holds',
    items: one(closeClaw()),
    uses: { type: 'mp_motor_run_until_stalled', name: 'close the claw' },
  },
  {
    id: 'claw-open',
    group: 'claw',
    label: 'open the claw by … °',
    items: one(openClaw()),
    uses: { type: 'mp_motor_run_for', name: 'open the claw' },
  },
  {
    id: 'claw-to',
    group: 'claw',
    label: 'claw motor go to position … °',
    items: one(clawTo(0)),
    uses: { type: 'mp_motor_run_to', name: 'go to position' },
  },
  {
    id: 'claw-zero',
    group: 'claw',
    label: 'set claw motor position to 0',
    items: one(clawZero()),
  },
  {
    id: 'variables',
    group: 'data',
    label: 'set, change and read the level’s variables',
    items: (variables) =>
      variables.flatMap((name) => [
        offer(setNumber(name, 0)),
        offer(changeVariable(name, 1)),
        offer(variable(name)),
      ]),
    uses: { type: 'variables_set', name: 'set' },
  },
  {
    id: 'compare',
    group: 'data',
    label: 'compare two values, and a number',
    items: () => [offer(compare()), offer(number(0))],
    uses: { type: 'logic_compare', name: 'compare' },
  },
  {
    // One list, my_list: a level needs no list of names of its own (ADR 0041, D8).
    id: 'lists',
    group: 'data',
    label: 'a list: add, for each, item, how many, take out, set and clear',
    items: () => [
      offer(addToList(DEFAULT_LIST_NAME, 90)),
      offer(forEachIn(DEFAULT_LIST_NAME, 'item')),
      offer(variable('item')),
      offer(itemOf(DEFAULT_LIST_NAME, 1)),
      offer(howManyIn(DEFAULT_LIST_NAME)),
      offer(takeOut(DEFAULT_LIST_NAME, 'FIRST')),
      offer(takeOut(DEFAULT_LIST_NAME, 'LAST')),
      offer(setItemOf(DEFAULT_LIST_NAME, 1, 0)),
      offer(clearList(DEFAULT_LIST_NAME)),
    ],
    uses: { type: 'mp_list_add', name: 'add to a list' },
  },
  {
    id: 'functions',
    group: 'functions',
    label: 'use the level’s blocks of your own (each is filled in its “define” block)',
    items: (_, functions) => functions.map((name) => offer(call(name))),
    uses: { type: 'mp_func_call', name: 'a block of your own' },
  },
  {
    id: 'at-once',
    group: 'together',
    label: 'at the same time (wait for all, or until the first one finishes)',
    items: one(atOnce()),
    uses: { type: 'mp_at_once', name: 'at the same time' },
  },
  {
    id: 'light',
    group: 'together',
    label: 'set button light to green, and turn it off',
    items: () => [offer(lightOn('GREEN')), offer(lightOff())],
  },
  {
    id: 'start-stop',
    group: 'events',
    label: 'start moving, and stop moving',
    items: () => [offer(startMoving()), offer(stopMoving())],
  },
  {
    id: 'wait-until',
    group: 'events',
    label: 'wait until … (nothing until the question is true)',
    items: one(waitUntil()),
    uses: { type: 'mp_wait_until', name: 'wait until' },
  },
  {
    id: 'when',
    group: 'events',
    label: 'when … (a stack of its own: its blocks run each time the question becomes true)',
    items: one(when()),
    uses: { type: 'mp_when', name: 'when' },
  },
  {
    id: 'stop-program',
    group: 'events',
    label: 'stop the program',
    items: one(stopProgram()),
  },
  {
    id: 'nav-start',
    group: 'navigator',
    label: 'keep track of where I am: start at x … y … facing …',
    items: one(navStart(200, 450, 0)),
    uses: { type: 'mp_nav_start', name: 'keep track of where I am' },
  },
  {
    id: 'nav-line',
    group: 'navigator',
    label: 'a line at x = … mm, and at y = … mm',
    items: () => [offer(navLine('X', 600)), offer(navLine('Y', 450))],
    uses: { type: 'mp_nav_line', name: 'a line at' },
  },
  {
    id: 'nav-drive-to',
    group: 'navigator',
    label: 'drive to x … y …',
    items: one(driveTo(800, 450)),
    uses: { type: 'mp_nav_drive_to', name: 'drive to' },
  },
  {
    id: 'nav-face',
    group: 'navigator',
    label: 'turn to face …°',
    items: one(faceTo(90)),
    uses: { type: 'mp_nav_face', name: 'turn to face' },
  },
  {
    id: 'nav-where',
    group: 'navigator',
    label: 'where I am: x, y or facing',
    items: () => [offer(whereAmI('X')), offer(whereAmI('Y')), offer(whereAmI('FACING'))],
  },
  {
    id: 'forever',
    group: 'controller',
    label: 'repeat forever (a controller program reads it again and again)',
    items: one(forever()),
    uses: { type: 'mp_forever', name: 'repeat forever' },
  },
  {
    id: 'controller-drive',
    group: 'controller',
    label: 'drive with the controller (one stick, two sticks or racing)',
    items: one(controllerDrive()),
    uses: { type: 'mp_ctrl_drive', name: 'drive with the controller' },
  },
  {
    id: 'controller-motor',
    group: 'controller',
    label: 'A and B run the claw motor',
    items: one(controllerMotor('A_B', 'E-')),
    uses: { type: 'mp_ctrl_motor', name: 'runs motors' },
  },
];

/** The blocks that read the controller: a level that offers one needs a recording (D14). */
export const CONTROLLER_BLOCKS: readonly string[] = ['controller-drive', 'controller-motor'];

export const ownBlock = (id: string): OwnBlock | null =>
  OWN_BLOCKS.find((block) => block.id === id) ?? null;

/** The blocks to start a new level with. */
export const DEFAULT_OWN_BLOCKS: readonly string[] = ['move', 'turn'];

/** A made level's toolbox, in the list's order. */
export function ownToolbox(
  blocks: readonly string[],
  variables: readonly string[],
  functions: readonly string[] = [],
): FlyoutItem[] {
  return OWN_BLOCKS.filter((block) => blocks.includes(block.id)).flatMap((block) => [
    ...block.items(variables, functions),
  ]);
}

/** Every block type in a block, its inputs (blocks and shadows) and the blocks under it. */
export function typesIn(block: BlockState | undefined, into = new Set<string>()): Set<string> {
  for (let at = block; at; at = at.next?.block) {
    into.add(at.type);
    for (const input of Object.values(at.inputs ?? {})) {
      typesIn(input.block, into);
      typesIn(input.shadow, into);
    }
  }
  return into;
}

/** How deep blocks may sit in one another, and how many (with their number shadows) a program may hold. */
export const MAX_DEPTH = 60;
export const MAX_BLOCKS = 1500;

/**
 * The inputs each block type the list can offer has, by name (`blocks.test`-checked against the
 * real block definitions). Blockly refuses a saved block with an input its block does not have, so
 * a file's program keeps only these. "if" has IF0, DO0, IF1, DO1… and ELSE.
 */
export const BLOCK_INPUTS: Readonly<Record<string, readonly string[]>> = {
  [PROGRAM_BLOCK]: [],
  mp_move: ['AMOUNT'],
  mp_move_turn: ['ANGLE'],
  mp_turn_angle: [],
  mp_wait_seconds: ['SECONDS'],
  controls_repeat_ext: ['TIMES', 'DO'],
  controls_whileUntil: ['BOOL', 'DO'],
  controls_if: [],
  mp_move_until: [],
  mp_sensor_color_is: [],
  mp_sensor_color: [],
  mp_color: [],
  mp_follow_between_until: [],
  mp_follow_line: ['MM'],
  mp_line_up: [],
  mp_square_wall: ['SECONDS'],
  mp_motor_run_until_stalled: [],
  mp_motor_run_for: ['AMOUNT'],
  mp_motor_run_to: ['ANGLE'],
  mp_motor_reset_position: [],
  variables_set: ['VALUE'],
  variables_get: [],
  math_change: ['DELTA'],
  logic_compare: ['A', 'B'],
  math_number: [],
  [DEFINE_BLOCK]: ['DO'],
  mp_func_call: [],
  mp_forever: ['DO'],
  mp_at_once: ['DO0', 'DO1'],
  mp_light_button: [],
  mp_light_button_off: [],
  mp_ctrl_drive: [],
  mp_ctrl_motor: [],
  mp_move_start: [],
  mp_move_stop: [],
  mp_wait_until: ['CONDITION'],
  mp_when: ['CONDITION'],
  mp_stop_program: [],
  // The list blocks (ADR 0041).
  mp_list_add: ['VALUE'],
  mp_list_each: ['DO'],
  mp_list_item: ['PLACE'],
  mp_list_count: [],
  mp_list_take: [],
  mp_list_set: ['PLACE', 'VALUE'],
  mp_list_clear: [],
  // The "Where am I" blocks (ADR 0027).
  mp_nav_start: ['X', 'Y', 'FACING'],
  mp_nav_line: ['AT'],
  mp_nav_drive_to: ['X', 'Y'],
  mp_nav_face: ['FACING'],
  mp_nav_where: [],
};

/** The most "else if" parts an "if" from a file may have. */
export const MAX_ELSE_IFS = 20;

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const NAME = /^[A-Z][A-Z0-9_]{0,31}$/;
const ID = /^[^\u0000-\u001f]{1,64}$/;

const inputAllowed = (type: string, name: string) =>
  type === 'controls_if'
    ? /^(IF|DO)(1?[0-9]|20)$/.test(name) || name === 'ELSE'
    : // "at the same time" has DO0 and DO1, and DO2 and DO3 with ⊕ (../blocks/tasks.ts).
      type === 'mp_at_once'
      ? /^DO[0-3]$/.test(name)
      : (BLOCK_INPUTS[type] ?? []).includes(name);

/**
 * A field's value as a saved block may hold it: a short text, a number, or a variable's id and
 * name (the name lets a toolbox drawn before the program's variables name it right: ./blocks.ts,
 * `varField`), and that it is a list (ADR 0041) if it is one.
 */
function cleanField(value: unknown): unknown {
  if (typeof value === 'string') return value.slice(0, 200);
  if (typeof value === 'number') return Number.isFinite(value) ? value : undefined;
  if (typeof value === 'boolean') return value;
  if (isObject(value) && typeof value.id === 'string' && ID.test(value.id)) {
    const list = value.type === LIST_VARIABLE_TYPE ? { type: LIST_VARIABLE_TYPE } : {};
    return typeof value.name === 'string' && value.name.length > 0
      ? { id: value.id, name: value.name.slice(0, 64), ...list }
      : { id: value.id };
  }
  return undefined;
}

/**
 * The extra state the offered blocks keep: an "if"'s parts, the motors ⊕ added, and the name a
 * call of a block of your own runs (without inputs: a made level's have none, D15).
 */
function cleanExtraState(type: string, value: unknown): unknown {
  if (!isObject(value)) return undefined;
  if (type === 'mp_func_call') {
    return typeof value.name === 'string' && FUNCTION_NAME.test(value.name)
      ? { name: value.name, inputs: [] }
      : undefined;
  }
  if (type === 'controls_if') {
    const count = value.elseIfCount;
    return {
      ...(typeof count === 'number' && Number.isFinite(count) && count > 0
        ? { elseIfCount: Math.min(MAX_ELSE_IFS, Math.floor(count)) }
        : {}),
      ...(value.hasElse === true ? { hasElse: true } : {}),
    };
  }
  if (type === 'mp_at_once') {
    const parts = Number(value.parts);
    return { parts: Number.isInteger(parts) ? Math.min(4, Math.max(2, parts)) : 2 };
  }
  if (type === 'mp_motor_run_for' && Array.isArray(value.more)) {
    return {
      more: value.more
        .filter(isObject)
        .slice(0, 6)
        .map((motor) => ({
          port: String(motor.port).slice(0, 2),
          ...(typeof motor.direction === 'string'
            ? { direction: motor.direction.slice(0, 20) }
            : {}),
        })),
    };
  }
  return undefined;
}

export type CleanProgram =
  | {
      readonly ok: true;
      readonly state: WorkspaceState;
      /** Block types MatPilot's made levels do not know, left out. */
      readonly unknown: readonly string[];
    }
  | { readonly ok: false; readonly reason: 'not-a-program' | 'too-big' };

/**
 * A program from a file or this browser, rebuilt from what a made level's blocks can be (ADR 0023
 * D6): each block's type, id, place, fields (short texts, numbers, variable ids), the inputs its
 * block has, the block under it, and the extra state of "if" (its parts, at most 20 "else if")
 * and of the claw's open block (its motors). Nothing else is kept: no locked or hidden blocks,
 * no comments, no unknown state for Blockly to act on. A block of a type the list does not know is
 * left out, with its blocks inside, and named in `unknown`.
 */
export function cleanProgram(value: unknown): CleanProgram {
  if (!isObject(value)) return { ok: false, reason: 'not-a-program' };
  const blocks = value.blocks;
  if (blocks !== undefined && (!isObject(blocks) || !Array.isArray(blocks.blocks ?? []))) {
    return { ok: false, reason: 'not-a-program' };
  }
  const unknown = new Set<string>();
  let count = 0;
  let tooBig = false;
  const clean = (block: unknown, depth: number): BlockState | undefined => {
    if (!isObject(block)) return undefined;
    count += 1;
    if (count > MAX_BLOCKS || depth > MAX_DEPTH) {
      tooBig = true;
      return undefined;
    }
    const type = typeof block.type === 'string' ? block.type.slice(0, 64) : '';
    if (!(type in BLOCK_INPUTS)) {
      unknown.add(type || '(none)');
      return undefined;
    }
    const fields: Record<string, unknown> = {};
    if (isObject(block.fields)) {
      for (const [name, field] of Object.entries(block.fields)) {
        const kept = NAME.test(name) ? cleanField(field) : undefined;
        if (kept !== undefined) fields[name] = kept;
      }
    }
    // A block of your own's name becomes a Python function's: only a name that can be one.
    if (
      type === DEFINE_BLOCK &&
      !(typeof fields.NAME === 'string' && FUNCTION_NAME.test(fields.NAME))
    ) {
      delete fields.NAME;
    }
    const inputs: Record<string, { block?: BlockState; shadow?: BlockState }> = {};
    if (isObject(block.inputs)) {
      for (const [name, input] of Object.entries(block.inputs)) {
        if (!inputAllowed(type, name) || !isObject(input)) continue;
        const inside = clean(input.block, depth + 1);
        const shadow = clean(input.shadow, depth + 1);
        if (inside || shadow) {
          inputs[name] = { ...(inside ? { block: inside } : {}), ...(shadow ? { shadow } : {}) };
        }
      }
    }
    // The block under this one is as deep as it: a long program is not a deep one.
    const under = isObject(block.next) ? clean(block.next.block, depth) : undefined;
    const extraState = cleanExtraState(type, block.extraState);
    const place = (n: unknown) =>
      typeof n === 'number' && Number.isFinite(n) ? Math.max(-1e5, Math.min(1e5, n)) : undefined;
    const x = place(block.x);
    const y = place(block.y);
    return {
      type,
      ...(typeof block.id === 'string' && ID.test(block.id) ? { id: block.id } : {}),
      ...(x !== undefined && y !== undefined ? { x, y } : {}),
      ...(Object.keys(fields).length > 0 ? { fields } : {}),
      ...(Object.keys(inputs).length > 0 ? { inputs } : {}),
      ...(under ? { next: { block: under } } : {}),
      ...(extraState !== undefined ? { extraState } : {}),
      ...(block.enabled === false ? { enabled: false } : {}),
    };
  };
  const tops = (
    (isObject(blocks) && Array.isArray(blocks.blocks) ? blocks.blocks : []) as unknown[]
  )
    .map((top) => clean(top, 0))
    .filter((top): top is BlockState => top !== undefined);
  if (tooBig) return { ok: false, reason: 'too-big' };
  const variables = Array.isArray(value.variables)
    ? value.variables
        .filter(isObject)
        .filter((each) => typeof each.name === 'string' && typeof each.id === 'string')
        .slice(0, 20)
        .map((each) => ({
          name: String(each.name).slice(0, 40),
          id: String(each.id).slice(0, 64),
          // A list's variable is of its own type (ADR 0041); every other is a plain one.
          ...(each.type === LIST_VARIABLE_TYPE ? { type: LIST_VARIABLE_TYPE } : {}),
        }))
    : [];
  return {
    ok: true,
    state: {
      blocks: { languageVersion: 0, blocks: tops },
      ...(variables.length > 0 ? { variables } : {}),
    },
    unknown: [...unknown],
  };
}

/** The block types in a program that a level with these blocks does not offer. */
export function notOffered(state: WorkspaceState, allowed: ReadonlySet<string>): string[] {
  const found = new Set<string>();
  for (const top of state.blocks?.blocks ?? []) typesIn(top, found);
  return [...found].filter((type) => !allowed.has(type));
}

/**
 * The block types a made level's programs may hold: its blocks', "when the program starts", and
 * the "define" blocks of its blocks of your own.
 */
export function allowedTypes(
  blocks: readonly string[],
  variables: readonly string[],
  functions: readonly string[] = [],
): Set<string> {
  const types = new Set<string>([PROGRAM_BLOCK]);
  for (const item of ownToolbox(blocks, variables, functions)) {
    if (item.kind === 'block') typesIn(item as unknown as BlockState, types);
  }
  if (blocks.includes('functions') && functions.length > 0) types.add(DEFINE_BLOCK);
  return types;
}
