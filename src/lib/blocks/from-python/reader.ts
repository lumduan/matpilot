/**
 * Turns the Python of one tab back into blocks (ADR 0014): each statement and expression is
 * matched against the Python a block generates (./../generator.ts, ./../simple-generator.ts,
 * ./../controller-generator.ts, ./../functions.ts, ./../shared.ts), and becomes that block. Python
 * that no block makes is a problem, marked where it is; the caller then changes nothing.
 *
 * When two blocks make the same Python (a simple and a detailed one, or "rotations" and
 * "degrees"), the reader takes the kind the replaced blocks used, else the first it lists.
 */
import type { SyntaxNode } from '@lezer/common';
import * as Blockly from 'blockly/core';
import { INPUT_OPTIONS, inputOption } from '../../controller/layout';
import { RUMBLES } from '../controller-definitions';
import { inputCode } from '../controller-generator';
import { cleanPlotLabel } from '../definitions';
import { formatMotorSet, type MotorChoice } from '../fields/port';
import { moreMotorsMark, motorsState as motorsBlock } from '../more-motors';
import { MATRIX_LEVELS, MATRIX_SIZE, matrixFromLevels } from '../fields/matrix-value';
import { FUNCTION_BLOCKS } from '../functions';
import {
  LIGHTS,
  MOTORS,
  NAV,
  RADIO,
  ROBOT,
  formatNumber,
  portDeviceName,
} from '../generator-context';
import { MESSAGE_BLOCKS } from '../messages';
import { shownName, type NamesShown } from '../names-shown';
import { NAV_BLOCKS } from '../navigator';
import { LISTS, LIST_BLOCKS } from '../names';
import { sentenceText } from '../language';
import { DEVICES, STALL_STRENGTH_DEFAULT, type DeviceType, type PortName } from '../pybricks';
import { LINE_NAMES, LINE_TARGETS } from '../../robots/line-program';
import { WALL_NAMES } from '../../robots/wall-program';
import { SHARED_BLOCKS } from '../shared';
import { NOTE_OPTIONS, SHADOW } from '../simple-definitions';
import { COLOR_VALUE_BLOCK, MAX_CASES, MIN_CASES, SWITCH_BLOCK, SWITCH_VALUE } from '../switch';
import { shadowFor, type BlockState } from './shadows';
import {
  Source,
  asCall,
  isAsyncDef,
  parts,
  statements,
  unwrap,
  type PythonProblem,
} from './syntax';
import { MAX_PARTS, MIN_PARTS, PART_PREFIX, TASKS_BLOCK } from '../tasks';
import { WHEN_BLOCK, WHEN_POLL_MS, WHEN_PREFIX } from '../events';

/** A call statement of a sequence, with its dotted name (`motor_c.run`). */
type CallLine = NonNullable<ReturnType<typeof asCall>> & { readonly path: string };

export const NO_BLOCK = 'There is no block for this yet.';
/** A Learn level offers only some blocks (ADR 0022): Python may become only those. */
export const NOT_OFFERED =
  'This level does not give you the block for this. Use the blocks it gives you.';

/** Every block type in a block and what it holds: its inputs, shadows and the blocks after it. */
export function blockTypes(block: BlockState | undefined, into = new Set<string>()): Set<string> {
  for (let at = block; at; at = at.next?.block) {
    into.add(at.type);
    for (const input of Object.values(at.inputs ?? {})) {
      blockTypes(input.block, into);
      blockTypes(input.shadow, into);
    }
  }
  return into;
}
/** How a place of "at the same time" is named in a message. */
const PLACE = `${PART_PREFIX}1`;
/** What the list blocks write, for a list used in another way: `list` is its name in Python. */
const listNames = (name: string, list: string) =>
  sentenceText(
    '“{name}” is a list. {add}({list}, 90) adds to it, {item}({list}, 1) is its first thing, len({list}) is how many it has, and {list}.clear() empties it.',
    { name, list, add: LISTS.add, item: LISTS.item },
  );
const COLOR_NAMES = 'The colour sensor blocks know Color.RED, YELLOW, GREEN, BLUE, WHITE and NONE.';

/** What one value input holds: a shadow (the toolbox's default), a block over it, or both. */
export interface InputState {
  block?: BlockState;
  shadow?: BlockState;
}

/**
 * A function a call may name: its define block's id, and its inputs' ids, each with what the child
 * calls it (`own`) beside its Python name.
 */
export interface FunctionRef {
  readonly id: string;
  readonly name: string;
  readonly own: string;
  readonly inputs: readonly {
    readonly id: string;
    readonly name: string;
    readonly own: string;
  }[];
}

/** A function's inputs, as its blocks keep them. */
const savedInputs = (ref: FunctionRef) =>
  ref.inputs.map((input) => ({ id: input.id, name: input.own }));

export interface ReaderContext {
  readonly source: Source;
  /** Devices set up in main, by Python name. */
  readonly devices: ReadonlyMap<string, { readonly id: string; readonly type: DeviceType }>;
  /** The tab's own variables, by Python name. */
  readonly variables: ReadonlyMap<string, string>;
  /** The tab's lists (../lists.ts), by Python name. */
  readonly lists: ReadonlyMap<string, string>;
  /** Shared variables, by Python name (also read as `setup.name`). */
  readonly shared: ReadonlyMap<string, string>;
  /** What the child calls them all (../names-shown.ts): a message names a thing as the blocks do. */
  readonly names: NamesShown;
  /** Functions this tab's text defines, by name. */
  readonly ownFunctions: ReadonlyMap<string, FunctionRef>;
  /** Other tabs' functions this tab may call as `tab.name()`, by tab name, then name. */
  readonly otherFunctions: ReadonlyMap<string, ReadonlyMap<string, FunctionRef>>;
  /** Functions of the main tab, which other tabs cannot use. */
  readonly mainFunctions: ReadonlySet<string>;
  /** Whether a variable may not take this name: Python's, the program's own, tabs, functions. */
  readonly isReserved: (name: string) => boolean;
  /** Names the text sets somewhere (`x = ...`, `for x in ...`), so reading them is fine. */
  readonly assigned: ReadonlySet<string>;
  /** Names the text adds something to (`list_add(x, ...)`): lists, new ones too. */
  readonly added: ReadonlySet<string>;
  /** `type` and `type|FIELD=value,...` of the blocks being replaced. */
  readonly signatures: ReadonlySet<string>;
  /** The `#` comments of the editable parts, in order: each goes to a block's comment. */
  readonly comments: readonly SyntaxNode[];
  /**
   * The block types the Python may become, in a Learn level (`readTabPython`'s `offered`); every
   * type when absent.
   */
  readonly offered?: ReadonlySet<string>;
}

type Span = { readonly from: number; readonly to: number };

/** The last block inside a block's last statement input (a loop's last line), or the block. */
function lastInside(block: BlockState): BlockState {
  const inputs = Object.entries((block.inputs ?? {}) as Record<string, { block?: BlockState }>);
  const statementInputs = inputs.filter(([name]) => /^(DO\d*|ELSE)$/.test(name));
  let last = statementInputs[statementInputs.length - 1]?.[1].block;
  if (!last) return block;
  while (last.next?.block) last = last.next.block;
  return lastInside(last);
}

/** Adds lines to a block's comment (the bubble on the block, which Python shows as `#`). */
export function addComment(block: BlockState, lines: readonly string[], before = false): void {
  if (lines.length === 0) return;
  const icons = (block.icons ?? {}) as Record<string, { text?: string } | undefined>;
  const old = icons.comment?.text;
  const all = before ? [...lines, ...(old ? [old] : [])] : [...(old ? [old] : []), ...lines];
  block.icons = {
    ...icons,
    comment: { text: all.join('\n'), pinned: false, height: 80, width: 220 },
  };
}

const SIMPLE_DEVICE = /^(motor|colour_sensor|distance_sensor|touch_sensor)_([a-f])$/;
const SPEED_NAME = /^motor_([a-f])_speed$/;
const SIMPLE_KIND = {
  motor: 'Motor',
  colour_sensor: 'ColorSensor',
  distance_sensor: 'UltrasonicSensor',
  touch_sensor: 'ForceSensor',
} as const;

const COMPARE: Record<string, string> = {
  '==': 'EQ',
  '!=': 'NEQ',
  '<': 'LT',
  '<=': 'LTE',
  '>': 'GT',
  '>=': 'GTE',
};
const ARITHMETIC: Record<string, string> = {
  '+': 'ADD',
  '-': 'MINUS',
  '*': 'MULTIPLY',
  '/': 'DIVIDE',
  '**': 'POWER',
};
const DRIVE_STYLES: Record<string, string> = {
  'one stick': 'ONE_STICK',
  tank: 'TANK',
  racing: 'RACING',
};
/** Blocks that make no Python of their own (they become Config), kept as they were. */
export const SILENT_BLOCKS: ReadonlySet<string> = new Set([
  'mp_ctrl_use',
  'mp_move_motors',
  'mp_move_wheels',
]);

let scratch: Blockly.Workspace | null = null;
const optionCache = new Map<string, readonly string[]>();

/** The values a dropdown field offers, read from a block of that type. */
export function fieldOptions(type: string, field: string): readonly string[] {
  const key = `${type}.${field}`;
  const known = optionCache.get(key);
  if (known) return known;
  scratch ??= new Blockly.Workspace();
  const block = scratch.newBlock(type);
  const found = block.getField(field);
  const values =
    found instanceof Blockly.FieldDropdown
      ? found.getOptions(false).map((option) => String(option[1]))
      : [];
  block.dispose(false);
  optionCache.set(key, values);
  return values;
}

/** Whether a shadow's field keeps `value` as it is (fields with a range clamp what they get). */
function keepsValue(type: string, field: string, value: number): boolean {
  const listed = fieldOptions(type, field);
  if (listed.length > 0) return listed.includes(String(value));
  scratch ??= new Blockly.Workspace();
  const block = scratch.newBlock(type);
  try {
    block.setFieldValue(String(value), field);
    return Number(block.getFieldValue(field)) === value;
  } catch {
    return false;
  } finally {
    block.dispose(false);
  }
}

/** The number field of each shadow type that holds a number. */
const NUMBER_SHADOWS: Record<string, string> = {
  math_number: 'NUM',
  mp_turn_angle: 'ANGLE',
  mp_percent: 'PERCENT',
  mp_steering: 'STEERING',
  [SHADOW.place]: 'PLACE',
};

/** The signature of a block state, to compare with the replaced blocks'. */
export function signatureOf(state: BlockState): string {
  const fields = Object.entries(state.fields ?? {})
    .filter(([, value]) => typeof value === 'string' || typeof value === 'number')
    .map(([name, value]) => `${name}=${String(value)}`)
    .sort();
  return `${state.type}|${fields.join(',')}`;
}

export function newId(): string {
  return Blockly.utils.idGenerator.genUid();
}

/** A statement list as Blockly's nested `next` chain. */
export function chain(blocks: readonly BlockState[]): BlockState | undefined {
  return blocks.reduceRight<BlockState | undefined>(
    (next, block) => (next ? { ...block, next: { block: next } } : block),
    undefined,
  );
}

const statementInput = (blocks: readonly BlockState[]) => {
  const first = chain(blocks);
  return first ? { block: first } : undefined;
};

/** The calls statements may make, to suggest one when a name is mistyped. */
const KNOWN_CALLS = [
  'print',
  'wait',
  `${ROBOT.robot}.straight`,
  `${ROBOT.robot}.turn`,
  `${ROBOT.robot}.drive`,
  `${ROBOT.robot}.brake`,
  'drive_with_steering',
  'set_movement_speed',
  LINE_NAMES.untilLine,
  LINE_NAMES.untilColor,
  LINE_NAMES.setLine,
  LINE_NAMES.follow,
  LINE_NAMES.followUntil,
  LINE_NAMES.between,
  LINE_NAMES.betweenUntil,
  LINE_NAMES.lineUp,
  WALL_NAMES.square,
  'hub.light.on',
  'hub.light.off',
  'hub.display.icon',
  'hub.display.number',
  'hub.display.text',
  'hub.display.off',
  'hub.display.pixel',
  LIGHTS.at,
  'hub.speaker.beep',
  'hub.speaker.volume',
  'timer.reset',
  'drive_with_controller',
  'controller_rumble',
  NAV.start,
  NAV.line,
  NAV.driveTo,
  NAV.face,
  LISTS.add,
  LISTS.set,
];
const MOTOR_METHODS = [
  'run',
  'run_angle',
  'run_target',
  'run_time',
  'dc',
  'stop',
  'brake',
  'hold',
  'reset_angle',
];

/** Letters to change, add or take away to get from one word to the other. */
function distance(a: string, b: string): number {
  const row = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i += 1) {
    let diagonal = row[0]!;
    row[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const above = row[j]!;
      row[j] = Math.min(row[j]! + 1, row[j - 1]! + 1, diagonal + (a[i - 1] === b[j - 1] ? 0 : 1));
      diagonal = above;
    }
  }
  return row[b.length]!;
}

/** The known name a mistyped one most likely meant (at most two letters off), if any. */
export function closest(wanted: string, known: readonly string[]): string | null {
  let best: string | null = null;
  let bestDistance = 3;
  for (const name of known) {
    const d = distance(wanted.toLowerCase(), name.toLowerCase());
    if (d > 0 && d < bestDistance) {
      best = name;
      bestDistance = d;
    }
  }
  return best;
}

const withGuess = (message: string, wanted: string, known: readonly string[]) => {
  const guess = closest(wanted, known);
  return guess ? `${message} ${sentenceText('Did you mean .{guess}()?', { guess })}` : message;
};

export class Reader {
  readonly problems: PythonProblem[] = [];
  /** Variables the text sets that the tab did not have: Python name to new id. */
  readonly newVariables = new Map<string, string>();
  /** Lists the text adds to that the tab did not have: Python name to new id. */
  readonly newLists = new Map<string, string>();
  /** The inputs of the function being read, by name. */
  private inputs: ReadonlyMap<string, FunctionRef['inputs'][number]> | null = null;
  private loops = 0;
  private readonly src: Source;
  private readonly comments: { readonly node: SyntaxNode; readonly text: string; used: boolean }[];
  /** Comments of the last body read that none of its blocks took: the caller's block takes them. */
  orphans: string[] = [];
  /**
   * With `offered`: for each statement being read, the types that a statement inside it already
   * said were not offered, so the outer one does not say so again over the whole loop or if.
   */
  private readonly notOfferedInside: Set<string>[] = [];

  constructor(private readonly ctx: ReaderContext) {
    this.src = ctx.source;
    this.comments = ctx.comments.map((node) => ({
      node,
      text: ctx.source.of(node).replace(/^#\s?/, '').trimEnd(),
      used: false,
    }));
  }

  /** The comments from `from` to `to` that no block has taken yet; they are taken now. */
  private take(from: number, to: number): { readonly node: SyntaxNode; readonly text: string }[] {
    const found = this.comments.filter(
      (comment) => !comment.used && comment.node.from >= from && comment.node.from < to,
    );
    for (const comment of found) comment.used = true;
    return found;
  }

  /** Whether `to` is on the line where the code before `from` ends (spaces after it skipped). */
  private sameLine(from: number, to: number): boolean {
    const end = this.src.text.slice(0, from).trimEnd().length;
    return !this.src.text.slice(end, to).includes('\n');
  }

  /** How far a line is indented, at `position`. */
  private indent(position: number): number {
    return position - (this.src.text.lastIndexOf('\n', position - 1) + 1);
  }

  /**
   * Gives each block the comments around its statement: those on the lines before it, those at
   * the end of its line, and those inside it that no inner block took. Comments after the last
   * statement go to the last block, or, when there is none, to `orphans`.
   */
  placeComments(
    nodes: readonly SyntaxNode[],
    blocks: readonly (BlockState | undefined)[],
    span: Span | null,
  ): void {
    let carry: string[] = [];
    let previous: BlockState | undefined;
    let previousNode: SyntaxNode | undefined;
    let previousEnd = span?.from ?? nodes[0]?.from ?? 0;
    // Comments after the previous statement: on its line, or indented under it (the end of a
    // loop), go to it; the others wait for the next block.
    const settle = (found: readonly { node: SyntaxNode; text: string }[]) => {
      const rest: string[] = [];
      for (const comment of found) {
        if (previous && this.sameLine(previousEnd, comment.node.from)) {
          addComment(previous, [comment.text]);
        } else if (
          previous &&
          previousNode &&
          this.indent(comment.node.from) > this.indent(previousNode.from)
        ) {
          addComment(lastInside(previous), [comment.text]);
        } else {
          rest.push(comment.text);
        }
      }
      return rest;
    };
    for (const [index, node] of nodes.entries()) {
      carry.push(...settle(this.take(previousEnd, node.from)));
      const block = blocks[index];
      const inside = this.take(node.from, node.to).map((comment) => comment.text);
      if (block) {
        addComment(block, carry, true);
        addComment(block, inside);
        carry = [];
        if (block !== previous) {
          previous = block;
          previousNode = node;
        }
      } else {
        carry.push(...inside);
      }
      previousEnd = node.to;
    }
    const after = [...carry, ...settle(span ? this.take(previousEnd, span.to) : [])];
    if (previous) {
      addComment(previous, after);
      this.orphans = [];
    } else {
      this.orphans = after;
    }
  }

  fail(node: SyntaxNode, message: string = sentenceText(NO_BLOCK)): null {
    return this.failAt(node.from, node.to, message);
  }

  private failAt(from: number, to: number, message: string): null {
    const problem = { from, to: Math.max(to, from + 1), message };
    const known = this.problems.some(
      (each) => each.from === problem.from && each.to === problem.to && each.message === message,
    );
    if (!known) this.problems.push(problem);
    return null;
  }

  /**
   * Picks among blocks that make the same Python: one the level offers, if it offers only some;
   * then the kind the replaced blocks used.
   */
  private choose(candidates: readonly BlockState[]): BlockState {
    const offered = this.ctx.offered;
    const usable = offered
      ? candidates.filter((each) => [...blockTypes(each)].every((type) => offered.has(type)))
      : [];
    const pool = usable.length > 0 ? usable : candidates;
    return (
      pool.find((each) => this.ctx.signatures.has(signatureOf(each))) ??
      pool.find((each) => this.ctx.signatures.has(each.type)) ??
      pool[0]!
    );
  }

  // --- Values --------------------------------------------------------------------------------

  /** The value for a block's input: a literal fills the toolbox's shadow, else a block over it. */
  input(node: SyntaxNode, type: string, name: string): InputState | null {
    const shadow = shadowFor(type, name);
    const literal = this.src.number(node);
    if (shadow && literal !== null) {
      const field = NUMBER_SHADOWS[shadow.type];
      if (field && keepsValue(shadow.type, field, literal)) {
        // A list's value is a text ("3"), a number field's a number.
        const kept = typeof shadow.fields?.[field] === 'string' ? String(literal) : literal;
        return { shadow: { ...shadow, fields: { ...shadow.fields, [field]: kept } } };
      }
    }
    const text = this.src.string(node);
    if (shadow?.type === 'text' && text !== null) {
      return { shadow: { type: 'text', fields: { TEXT: text } } };
    }
    const block = this.value(node);
    if (!block) return null;
    return shadow ? { shadow, block } : { block };
  }

  /** A value block for an expression. */
  value(node: SyntaxNode): BlockState | null {
    const src = this.src;
    const inner = unwrap(node);
    const number = src.number(inner);
    if (number !== null) return { type: 'math_number', fields: { NUM: number } };
    switch (inner.name) {
      case 'String': {
        const text = src.string(inner);
        return text === null
          ? this.fail(inner, sentenceText('Blocks only hold plain text in quotes here.'))
          : { type: 'text', fields: { TEXT: text } };
      }
      case 'Boolean':
        return {
          type: 'logic_boolean',
          fields: { BOOL: src.of(inner) === 'True' ? 'TRUE' : 'FALSE' },
        };
      case 'VariableName':
        return this.name(inner);
      case 'MemberExpression':
        return this.member(inner);
      case 'CallExpression':
        return this.callValue(inner);
      case 'BinaryExpression':
        return this.binary(inner);
      case 'UnaryExpression':
        return this.unary(inner);
      default:
        return this.fail(inner);
    }
  }

  private name(node: SyntaxNode): BlockState | null {
    const name = this.src.of(node);
    const input = this.inputs?.get(name);
    if (input) {
      return { type: FUNCTION_BLOCKS.input, extraState: { input: input.id, name: input.own } };
    }
    const shared = this.ctx.shared.get(name);
    if (shared) return { type: SHARED_BLOCKS.get, fields: { VAR: { id: shared } } };
    const variable = this.variable(node, false);
    return variable ? { type: 'variables_get', fields: { VAR: { id: variable } } } : null;
  }

  /** The id of the tab's variable with this Python name; a new one if the text sets it. */
  private variable(node: SyntaxNode, setting: boolean): string | null {
    const name = this.src.of(node);
    const known = this.ctx.variables.get(name) ?? this.newVariables.get(name);
    if (known) return known;
    if (this.ctx.lists.has(name) || this.ctx.added.has(name)) {
      return this.fail(node, this.listNames(name));
    }
    if (this.ctx.devices.has(name)) {
      return this.fail(
        node,
        sentenceText('“{name}” is a device. Blocks use it, but cannot change it.', {
          name: shownName(name, this.ctx.names),
        }),
      );
    }
    if (this.ctx.isReserved(name) || SIMPLE_DEVICE.test(name) || SPEED_NAME.test(name)) {
      return this.fail(
        node,
        setting
          ? sentenceText('“{name}” is a name the program uses itself. Choose another name.', {
              name,
            })
          : sentenceText('Blocks cannot use “{name}” on its own here.', { name }),
      );
    }
    if (!/^[A-Za-z][A-Za-z0-9_]*$/.test(name)) {
      return this.fail(
        node,
        sentenceText('A variable name starts with a letter, then letters, numbers or _.'),
      );
    }
    if (!setting && !this.ctx.assigned.has(name)) {
      return this.fail(
        node,
        sentenceText(
          'There is no variable called “{name}”. Set it first, for example {name} = 0.',
          {
            name,
          },
        ),
      );
    }
    const id = newId();
    this.newVariables.set(name, id);
    return id;
  }

  /**
   * The id of the tab's list with this Python name; a new one if the text adds to it (`adding`,
   * or anywhere: the first thing added is what makes a list in Python, as `x = 0` makes a
   * variable).
   */
  private list(node: SyntaxNode, adding = false): string | null {
    const name = this.src.of(node);
    if (node.name !== 'VariableName')
      return this.fail(
        node,
        sentenceText('Say which list by its name, for example {add}(route, 90).', {
          add: LISTS.add,
        }),
      );
    const known = this.ctx.lists.get(name) ?? this.newLists.get(name);
    if (known && !this.inputs?.has(name)) return known;
    if (
      this.inputs?.has(name) ||
      this.ctx.variables.has(name) ||
      this.newVariables.has(name) ||
      this.ctx.shared.has(name)
    ) {
      return this.fail(
        node,
        sentenceText('“{name}” holds one thing: it is not a list. Use a list’s name here.', {
          name: this.inputs?.get(name)?.own ?? shownName(name, this.ctx.names),
        }),
      );
    }
    if (this.ctx.devices.has(name) || this.ctx.isReserved(name) || SIMPLE_DEVICE.test(name)) {
      return this.fail(
        node,
        sentenceText('“{name}” is a name the program uses itself. Choose another name.', { name }),
      );
    }
    if (!/^[A-Za-z][A-Za-z0-9_]*$/.test(name)) {
      return this.fail(
        node,
        sentenceText('A list’s name starts with a letter, then letters, numbers or _.'),
      );
    }
    if (!adding && !this.ctx.added.has(name)) {
      return this.fail(
        node,
        sentenceText(
          'There is no list called “{name}”. Add something to it first: {add}({name}, 90).',
          { name, add: LISTS.add },
        ),
      );
    }
    const id = newId();
    this.newLists.set(name, id);
    return id;
  }

  private listNames(name: string): string {
    return listNames(shownName(name, this.ctx.names), name);
  }

  /** Whether a name is one of the tab's lists, or one the text adds to. */
  private isList(name: string): boolean {
    return this.ctx.lists.has(name) || this.ctx.added.has(name);
  }

  /** A shared variable written `name` or `setup.name`. */
  private sharedTarget(node: SyntaxNode): string | null {
    const path = this.src.dotted(node);
    if (!path) return null;
    const name =
      path.length === 2 && path[0] === 'setup' ? path[1]! : path.length === 1 ? path[0]! : null;
    return name ? (this.ctx.shared.get(name) ?? null) : null;
  }

  /** The port of a motor speed written `motor_a_speed` or `setup.motor_a_speed`. */
  private speedPort(node: SyntaxNode): PortName | null {
    const path = this.src.dotted(node);
    if (!path) return null;
    const name =
      path.length === 2 && path[0] === 'setup' ? path[1]! : path.length === 1 ? path[0]! : '';
    const match = SPEED_NAME.exec(name);
    return match ? (match[1]!.toUpperCase() as PortName) : null;
  }

  private member(node: SyntaxNode): BlockState | null {
    const shared = this.sharedTarget(node);
    if (shared) return { type: SHARED_BLOCKS.get, fields: { VAR: { id: shared } } };
    // A colour the colour sensor knows: Color.RED
    if (this.src.dotted(node)?.[0] === 'Color') {
      const color = this.enumValue(node, 'Color', COLOR_VALUE_BLOCK, 'COLOR');
      return color
        ? { type: COLOR_VALUE_BLOCK, fields: { COLOR: color } }
        : this.fail(node, sentenceText(COLOR_NAMES));
    }
    // hub.imu.tilt()[0]
    const [object, index, extra] = parts(node);
    if (object && index && !extra && index.name !== 'PropertyName') {
      const call = asCall(this.src, object);
      const axis = this.src.number(index);
      if (
        call &&
        this.src.dotted(call.callee)?.join('.') === 'hub.imu.tilt' &&
        call.args.positional.length === 0 &&
        (axis === 0 || axis === 1)
      ) {
        return { type: 'mp_hub_tilt', fields: { AXIS: String(axis) } };
      }
      // route[0], in Python's own way, which counts from 0.
      const name = this.src.of(object);
      if (this.isList(name)) return this.fail(node, this.listNames(name));
    }
    return this.fail(node);
  }

  /** `name` from `Name.X` if X is one of the field's options. */
  private enumValue(node: SyntaxNode | undefined, prefix: string, type: string, field: string) {
    if (!node) return null;
    const path = this.src.dotted(node);
    if (!path || path.length !== 2 || path[0] !== prefix) return null;
    return fieldOptions(type, field).includes(path[1]!) ? path[1]! : null;
  }

  /** A device of the simple blocks: `motor_a` and the like. */
  private simpleDevice(
    name: string,
  ): { kind: (typeof SIMPLE_KIND)[keyof typeof SIMPLE_KIND]; port: PortName } | null {
    const match = SIMPLE_DEVICE.exec(name);
    if (!match) return null;
    return {
      kind: SIMPLE_KIND[match[1] as keyof typeof SIMPLE_KIND],
      port: match[2]!.toUpperCase() as PortName,
    };
  }

  private callValue(node: SyntaxNode): BlockState | null {
    const src = this.src;
    const call = asCall(src, node)!;
    const { positional: args, keywords, unsupported } = call.args;
    if (unsupported || keywords.size > 0) return this.fail(node);
    const callee = unwrap(call.callee);
    // ''.join([str(x) for x in [a, b, c]]): "join text" with three items or more.
    if (callee.name === 'MemberExpression') {
      const [object, property] = parts(callee);
      if (
        object &&
        property &&
        src.string(object) === '' &&
        src.of(property) === 'join' &&
        args.length === 1
      ) {
        const items = this.joinItems(args[0]!);
        if (items) return this.textJoin(items, true);
      }
    }
    const path = src.dotted(callee);
    if (!path) return this.fail(node);
    const dotted = path.join('.');
    const one = (type: string, input: string, field?: Record<string, string>) => {
      if (args.length !== 1) return this.fail(node);
      const value = this.input(args[0]!, type, input);
      return value
        ? { type, ...(field ? { fields: field } : {}), inputs: { [input]: value } }
        : null;
    };
    switch (dotted) {
      case 'str':
        return args.length === 1 ? this.textJoin([args[0]!], false) : this.fail(node);
      case 'round':
        return one('math_round', 'NUM', { OP: 'ROUND' });
      case 'math.ceil':
        return one('math_round', 'NUM', { OP: 'ROUNDUP' });
      case 'math.floor':
        return one('math_round', 'NUM', { OP: 'ROUNDDOWN' });
      case 'random.randint': {
        if (args.length !== 2) return this.fail(node);
        const from = this.input(args[0]!, 'math_random_int', 'FROM');
        const to = this.input(args[1]!, 'math_random_int', 'TO');
        return from && to ? { type: 'math_random_int', inputs: { FROM: from, TO: to } } : null;
      }
      case NAV.x:
      case NAV.y:
      case NAV.facing:
        // "where I am" (ADR 0027): the navigator's estimate.
        return args.length === 0
          ? {
              type: NAV_BLOCKS.where,
              fields: { WHAT: dotted === NAV.x ? 'X' : dotted === NAV.y ? 'Y' : 'FACING' },
            }
          : this.fail(
              node,
              sentenceText('“where I am” writes {code}(), with nothing in the brackets.', {
                code: dotted,
              }),
            );
      case `${RADIO.radio}.observe`:
        // "last message" (ADR 0026, D3): the other robot, on the channel this robot hears.
        return args.length === 1 && src.of(args[0]!) === RADIO.hear
          ? { type: MESSAGE_BLOCKS.last }
          : this.fail(
              node,
              sentenceText('The message blocks hear the other robot: radio.observe({channel}).', {
                channel: RADIO.hear,
              }),
            );
      case LISTS.item: {
        // "item … of [list]" (../lists.ts): the first is 1.
        if (args.length !== 2) {
          return this.fail(
            node,
            sentenceText(
              '“item … of” writes {code}(route, 1): the list, then the place. The first is 1.',
              { code: LISTS.item },
            ),
          );
        }
        const list = this.list(args[0]!);
        const place = this.input(args[1]!, LIST_BLOCKS.item, 'PLACE');
        return list && place
          ? { type: LIST_BLOCKS.item, fields: { LIST: { id: list } }, inputs: { PLACE: place } }
          : null;
      }
      case 'len': {
        if (args.length !== 1) {
          return this.fail(
            node,
            sentenceText('“how many in” writes len(route), with the list in the brackets.'),
          );
        }
        const list = this.list(args[0]!);
        return list ? { type: LIST_BLOCKS.count, fields: { LIST: { id: list } } } : null;
      }
      case LISTS.takeFirst:
      case LISTS.takeLast: {
        if (args.length !== 1) {
          return this.fail(
            node,
            sentenceText('“take out the …” writes {code}(route), with the list in the brackets.', {
              code: dotted,
            }),
          );
        }
        const list = this.list(args[0]!);
        const end = dotted === LISTS.takeFirst ? 'FIRST' : 'LAST';
        return list ? { type: LIST_BLOCKS.take, fields: { END: end, LIST: { id: list } } } : null;
      }
      case 'timer.time':
        return args.length === 0 ? { type: 'mp_timer' } : this.fail(node);
      case `${ROBOT.robot}.stalled`:
        return args.length === 0 ? { type: 'mp_move_stalled' } : this.fail(node);
      case 'controller_pressed':
      case 'controller_just_pressed': {
        const button = args[args.length - 1];
        const name = this.enumValue(button, 'Button', 'mp_ctrl_pressed', 'BUTTON');
        const slotOk =
          dotted === 'controller_pressed'
            ? args.length === 1
            : args.length === 2 && src.number(args[0]!) !== null;
        if (!name || !slotOk) return this.fail(node);
        return {
          type: dotted === 'controller_pressed' ? 'mp_ctrl_pressed' : 'mp_ctrl_clicked',
          fields: { BUTTON: name },
        };
      }
      case 'controller_value': {
        const option = this.controllerValue(node);
        return option ? { type: 'mp_ctrl_value', fields: { VALUE: option } } : this.fail(node);
      }
      default:
        break;
    }
    if (path.length === 2 && this.isList(path[0]!))
      return this.fail(node, this.listNames(path[0]!));
    if (path.length === 2 && args.length === 0) {
      const [device, method] = path as [string, string];
      const simple = this.simpleDevice(device);
      if (simple) {
        const type = (
          {
            'Motor.angle': 'mp_motor_position',
            'Motor.stalled': 'mp_motor_stalled',
            'ColorSensor.color': 'mp_sensor_color',
            'ColorSensor.reflection': 'mp_sensor_reflection',
            'UltrasonicSensor.distance': 'mp_sensor_distance',
            'ForceSensor.pressed': 'mp_sensor_pressed',
            'ForceSensor.force': 'mp_sensor_force',
          } as Record<string, string>
        )[`${simple.kind}.${method}`];
        return type ? { type, fields: { PORT: simple.port } } : this.fail(node);
      }
      const known = this.ctx.devices.get(device);
      if (known) {
        const type = (
          {
            'Motor.angle': 'mp_motor_angle',
            'Motor.speed': 'mp_motor_speed',
            'ColorSensor.reflection': 'mp_color_reflection',
            'ColorSensor.ambient': 'mp_color_ambient',
            'UltrasonicSensor.distance': 'mp_ultrasonic_distance',
            'ForceSensor.force': 'mp_force_force',
            'ForceSensor.pressed': 'mp_force_pressed',
            'ForceSensor.touched': 'mp_force_touched',
          } as Record<string, string>
        )[`${known.type}.${method}`];
        const field = known.type === 'Motor' ? 'MOTOR' : 'SENSOR';
        return type
          ? { type, fields: { [field]: { id: known.id } } }
          : this.fail(
              node,
              sentenceText('A {device} has no block for .{method}().', {
                device: sentenceText(DEVICES[known.type].label),
                method,
              }),
            );
      }
    }
    if (this.ctx.ownFunctions.has(path[0]!) || this.ctx.otherFunctions.has(path[0]!)) {
      return this.fail(
        node,
        sentenceText('A function block does not give back a value, so it cannot go here.'),
      );
    }
    return this.fail(node);
  }

  /** The controller value option whose Python this is. */
  private controllerValue(node: SyntaxNode): string | null {
    const text = this.src.compact(node);
    for (const value of fieldOptions('mp_ctrl_value', 'VALUE')) {
      const option = inputOption(value);
      if (
        option &&
        option.input.kind !== 'pair' &&
        inputCode(option.input).replace(/\s+/g, '') === text
      ) {
        return value;
      }
    }
    return null;
  }

  /** The items of `[str(x) for x in [a, b, c]]`. */
  private joinItems(node: SyntaxNode): SyntaxNode[] | null {
    const inner = unwrap(node);
    if (inner.name !== 'ArrayComprehensionExpression') return null;
    const children = parts(inner);
    const [element, forWord, name, inWord, list, extra] = children;
    if (!element || !forWord || !name || !inWord || !list || extra) return null;
    if (forWord.name !== 'for' || inWord.name !== 'in' || list.name !== 'ArrayExpression')
      return null;
    const variable = this.src.of(name);
    if (this.src.compact(element) !== `str(${variable})`) return null;
    return parts(list);
  }

  /** "join text" with the items (`str(x)` inside "+" or str() is read as the item x). */
  private textJoin(items: readonly SyntaxNode[], raw: boolean): BlockState | null {
    const inputs: Record<string, InputState> = {};
    for (const [index, item] of items.entries()) {
      let node = unwrap(item);
      if (!raw) {
        const call = asCall(this.src, node);
        if (
          call &&
          this.src.dotted(call.callee)?.join('.') === 'str' &&
          call.args.positional.length === 1
        ) {
          node = call.args.positional[0]!;
        }
      }
      const block = this.value(node);
      if (!block) return null;
      inputs[`ADD${index}`] = { block };
    }
    return { type: 'text_join', extraState: { itemCount: items.length }, inputs };
  }

  /** The items of a chain of `+` if each is text in quotes or str(...); else `null`. */
  private textItems(node: SyntaxNode): SyntaxNode[] | null {
    const inner = unwrap(node);
    if (inner.name === 'BinaryExpression') {
      const [left, op, right] = parts(inner);
      if (left && op && right && this.src.of(op) === '+') {
        const before = this.textItems(left);
        const after = this.textItems(right);
        return before && after ? [...before, ...after] : null;
      }
    }
    if (inner.name === 'String') return [inner];
    const call = asCall(this.src, inner);
    if (
      call &&
      this.src.dotted(call.callee)?.join('.') === 'str' &&
      call.args.positional.length === 1
    ) {
      return [inner];
    }
    return null;
  }

  private binary(node: SyntaxNode): BlockState | null {
    const src = this.src;
    const [left, op, right, extra] = parts(node);
    if (!left || !op || !right || extra) return this.fail(node);
    const operator = src.of(op).replace(/\s+/g, ' ');
    if (op.name === 'CompareOp' || operator === '==' || operator === '!=') {
      const leftInner = unwrap(left);
      if (
        leftInner.name === 'BinaryExpression' &&
        parts(leftInner)[1]?.name === 'CompareOp' &&
        left === leftInner
      ) {
        return this.fail(
          node,
          sentenceText('Compare two things at a time, for example (0 < x) and (x < 10).'),
        );
      }
      const special = this.comparison(node, left, operator, right);
      if (special !== undefined) return special;
      const a = this.input(left, 'logic_compare', 'A');
      const b = this.input(right, 'logic_compare', 'B');
      const code = COMPARE[operator];
      return a && b && code
        ? { type: 'logic_compare', fields: { OP: code }, inputs: { A: a, B: b } }
        : code
          ? null
          : this.fail(op);
    }
    if (operator === 'in') {
      // Button.LEFT in hub.buttons.pressed()
      const button = this.enumValue(left, 'Button', 'mp_hub_button', 'BUTTON');
      const call = asCall(src, right);
      if (
        button &&
        call &&
        src.dotted(call.callee)?.join('.') === 'hub.buttons.pressed' &&
        call.args.positional.length === 0
      ) {
        return { type: 'mp_hub_button', fields: { BUTTON: button } };
      }
      return this.fail(node);
    }
    if (operator === 'and' || operator === 'or') {
      const a = this.input(left, 'logic_operation', 'A');
      const b = this.input(right, 'logic_operation', 'B');
      return a && b
        ? {
            type: 'logic_operation',
            fields: { OP: operator === 'and' ? 'AND' : 'OR' },
            inputs: { A: a, B: b },
          }
        : null;
    }
    if (operator === '+') {
      const items = this.textItems(node);
      if (items && items.length >= 2) return this.textJoin(items, false);
    }
    if (operator === '%') {
      const a = this.input(left, 'math_modulo', 'DIVIDEND');
      const b = this.input(right, 'math_modulo', 'DIVISOR');
      return a && b ? { type: 'math_modulo', inputs: { DIVIDEND: a, DIVISOR: b } } : null;
    }
    const code = ARITHMETIC[operator];
    if (!code) return this.fail(op);
    // The controller's "triggers": controller_value(5) - controller_value(4).
    if (operator === '-') {
      const option = this.controllerValue(node);
      if (option) return { type: 'mp_ctrl_value', fields: { VALUE: option } };
    }
    const a = this.input(left, 'math_arithmetic', 'A');
    const b = this.input(right, 'math_arithmetic', 'B');
    return a && b
      ? { type: 'math_arithmetic', fields: { OP: code }, inputs: { A: a, B: b } }
      : null;
  }

  /** Comparisons that are sensor blocks; `undefined` when it is a plain comparison. */
  private comparison(
    node: SyntaxNode,
    left: SyntaxNode,
    operator: string,
    right: SyntaxNode,
  ): BlockState | null | undefined {
    const call = asCall(this.src, left);
    const path = call && call.args.positional.length === 0 ? this.src.dotted(call.callee) : null;
    if (!path || path.length !== 2) return undefined;
    const [device, method] = path as [string, string];
    const simple = this.simpleDevice(device);
    const known = this.ctx.devices.get(device);
    if (operator === '==' && method === 'color') {
      if (simple?.kind === 'ColorSensor') {
        const color = this.enumValue(right, 'Color', 'mp_sensor_color_is', 'COLOR');
        return color
          ? { type: 'mp_sensor_color_is', fields: { PORT: simple.port, COLOR: color } }
          : this.fail(right, sentenceText(COLOR_NAMES));
      }
      if (known?.type === 'ColorSensor') {
        const color = this.enumValue(right, 'Color', 'mp_color_sees', 'COLOR');
        return color
          ? { type: 'mp_color_sees', fields: { SENSOR: { id: known.id }, COLOR: color } }
          : this.fail(right, sentenceText(COLOR_NAMES));
      }
      return undefined;
    }
    if (operator === '<' && method === 'distance' && simple?.kind === 'UltrasonicSensor') {
      const distance = this.input(right, 'mp_sensor_closer', 'DISTANCE');
      const b = this.input(right, 'logic_compare', 'B');
      if (!distance || !b) return null;
      return this.choose([
        { type: 'mp_sensor_closer', fields: { PORT: simple.port }, inputs: { DISTANCE: distance } },
        {
          type: 'logic_compare',
          fields: { OP: 'LT' },
          inputs: {
            A: { block: { type: 'mp_sensor_distance', fields: { PORT: simple.port } } },
            B: b,
          },
        },
      ]);
    }
    return undefined;
  }

  private unary(node: SyntaxNode): BlockState | null {
    const [op, operand] = parts(node);
    if (!op || !operand) return this.fail(node);
    const operator = this.src.of(op);
    if (operator === 'not') {
      const value = this.input(operand, 'logic_negate', 'BOOL');
      return value ? { type: 'logic_negate', inputs: { BOOL: value } } : null;
    }
    if (operator === '+') return this.value(operand);
    if (operator === '-') {
      // -x is 0 - x in blocks.
      const b = this.input(operand, 'math_arithmetic', 'B');
      const zero = shadowFor('math_arithmetic', 'A');
      return b
        ? {
            type: 'math_arithmetic',
            fields: { OP: 'MINUS' },
            inputs: {
              A: zero
                ? { shadow: { ...zero, fields: { NUM: 0 } } }
                : { block: { type: 'math_number', fields: { NUM: 0 } } },
              B: b,
            },
          }
        : null;
    }
    return this.fail(node);
  }

  // --- Numbers the generator scaled or negated -------------------------------------------------

  /** `-x` (or a negative number): the sign and what is left. */
  private sign(node: SyntaxNode): { negative: boolean; node: SyntaxNode; literal: number | null } {
    const inner = unwrap(node);
    if (inner.name === 'UnaryExpression') {
      const [op, operand] = parts(inner);
      if (op && operand && this.src.of(op) === '-') {
        return { negative: true, node: unwrap(operand), literal: this.src.number(operand) };
      }
    }
    return { negative: false, node: inner, literal: this.src.number(inner) };
  }

  /**
   * The input whose value the generator multiplied by `factor` (seconds to ms, rotations to
   * degrees): a number divided back, or `x * factor` read as x. `null` when it is neither.
   */
  private unscaled(
    node: SyntaxNode,
    factor: number,
    type: string,
    input: string,
  ): InputState | null | undefined {
    const literal = this.src.number(node);
    if (literal !== null) {
      const value = Number(formatNumber(literal / factor));
      if (formatNumber(value * factor) !== formatNumber(literal)) return undefined;
      const shadow = shadowFor(type, input);
      const field = shadow ? NUMBER_SHADOWS[shadow.type] : undefined;
      if (shadow && field && keepsValue(shadow.type, field, value)) {
        return { shadow: { ...shadow, fields: { ...shadow.fields, [field]: value } } };
      }
      return {
        ...(shadow ? { shadow } : {}),
        block: { type: 'math_number', fields: { NUM: value } },
      };
    }
    const inner = unwrap(node);
    if (inner.name !== 'BinaryExpression') return undefined;
    const [left, op, right] = parts(inner);
    if (!left || !op || !right || this.src.of(op) !== '*' || this.src.number(right) !== factor)
      return undefined;
    return this.input(left, type, input);
  }

  // --- Statements --------------------------------------------------------------------------------

  /**
   * Reads statements into a chain; a problem in one does not stop the others being read. The
   * comments in `span` go to the blocks (see placeComments).
   */
  body(nodes: readonly SyntaxNode[], span: Span | null = null): BlockState[] {
    const out: BlockState[] = [];
    // One entry per statement read: the statements it used (as one node range) and its block.
    const ranges: SyntaxNode[] = [];
    const firsts: (BlockState | undefined)[] = [];
    let i = 0;
    while (i < nodes.length) {
      const result = this.statement(nodes, i);
      out.push(...result.blocks);
      ranges.push(nodes[i]!);
      firsts.push(result.blocks[0]);
      // A block made from several statements takes the comments between them too.
      for (let extra = 1; extra < result.used; extra += 1) {
        ranges.push(nodes[i + extra]!);
        firsts.push(result.blocks[0]);
      }
      i += result.used;
    }
    this.placeComments(ranges, firsts, span);
    return out;
  }

  /** The statements of a Body node, `pass` alone being none, with the comments in it. */
  bodyOf(body: SyntaxNode | null | undefined): BlockState[] {
    if (!body) return [];
    const nodes = statements(body).filter((node) => node.name !== 'PassStatement');
    return this.body(nodes, { from: body.from, to: body.to });
  }

  /** bodyOf, and the comments it could not give to a block (the caller's block takes them). */
  private bodyAndOrphans(body: SyntaxNode | null | undefined): {
    blocks: BlockState[];
    orphans: string[];
  } {
    const blocks = this.bodyOf(body);
    const orphans = this.orphans;
    this.orphans = [];
    return { blocks, orphans };
  }

  /**
   * A statement's blocks. In a Learn level, a block it needs that the level does not offer is a
   * problem on the statement's first line: on the innermost statement that needs it, so a loop
   * is not marked for a block in its body.
   */
  private statement(
    nodes: readonly SyntaxNode[],
    i: number,
  ): { blocks: BlockState[]; used: number } {
    const offered = this.ctx.offered;
    if (!offered) return this.readStatement(nodes, i);
    const inside = new Set<string>();
    this.notOfferedInside.push(inside);
    const result = this.readStatement(nodes, i);
    this.notOfferedInside.pop();
    const missing = new Set<string>();
    for (const block of result.blocks) {
      for (const type of blockTypes(block)) {
        if (!offered.has(type) && !inside.has(type)) missing.add(type);
      }
    }
    if (missing.size > 0) {
      const node = nodes[i]!;
      const lineEnd = this.src.text.indexOf('\n', node.from);
      this.failAt(
        node.from,
        lineEnd < 0 ? node.to : Math.min(node.to, lineEnd),
        sentenceText(NOT_OFFERED),
      );
    }
    const outer = this.notOfferedInside.at(-1);
    if (outer) for (const type of [...inside, ...missing]) outer.add(type);
    return result;
  }

  private readStatement(
    nodes: readonly SyntaxNode[],
    i: number,
  ): { blocks: BlockState[]; used: number } {
    const node = nodes[i]!;
    const sequence = this.sequence(nodes, i);
    if (sequence) return sequence;
    const one = (block: BlockState | null) => ({ blocks: block ? [block] : [], used: 1 });
    switch (node.name) {
      case 'PassStatement':
        return { blocks: [], used: 1 };
      case 'ExpressionStatement':
        return one(this.callStatement(node, parts(node)[0]!));
      case 'AssignStatement':
        return one(this.assign(node));
      case 'UpdateStatement':
        return one(this.update(node));
      case 'IfStatement':
        return one(this.ifStatement(node));
      case 'ForStatement':
        return one(this.forStatement(node));
      case 'WhileStatement':
        return one(this.whileStatement(node));
      case 'BreakStatement':
      case 'ContinueStatement':
        if (this.loops === 0) {
          return one(
            this.fail(
              node,
              sentenceText('“{word}” only works inside a loop.', { word: this.src.of(node) }),
            ),
          );
        }
        return one({
          type: 'controls_flow_statements',
          fields: { FLOW: node.name === 'BreakStatement' ? 'BREAK' : 'CONTINUE' },
        });
      case 'RaiseStatement':
        return one(
          this.src.compact(node) === 'raiseSystemExit'
            ? { type: 'mp_stop_program' }
            : this.fail(node),
        );
      case 'FunctionDefinition':
        return one(
          this.fail(node, sentenceText('Functions go in the “Functions” part, above Main.')),
        );
      case 'ReturnStatement':
        return one(
          this.fail(
            node,
            sentenceText(
              'Function blocks do not give back a value, so there is no block for return.',
            ),
          ),
        );
      case 'ScopeStatement':
        return one(
          this.fail(node, sentenceText('Blocks write “global” themselves where it is needed.')),
        );
      default:
        return one(this.fail(node));
    }
  }

  /** Python that several statements make for one block. */
  private sequence(
    nodes: readonly SyntaxNode[],
    i: number,
  ): { blocks: BlockState[]; used: number } | null {
    const src = this.src;
    const callAt = (index: number) => {
      const node = nodes[index];
      if (node?.name !== 'ExpressionStatement') return null;
      const call = asCall(src, parts(node)[0]!);
      const path = call ? src.dotted(call.callee) : null;
      return call && path ? { ...call, path: path.join('.') } : null;
    };
    if (nodes[i]?.name === 'FunctionDefinition' && isAsyncDef(nodes[i]!)) {
      return this.tasksBlock(nodes, i);
    }
    const motors = this.severalMotors(nodes, i, callAt);
    if (motors) return motors;
    const first = callAt(i);
    const second = callAt(i + 1);
    const third = callAt(i + 2);
    // move for seconds: robot.drive(robot.settings()[0], 0); wait(ms); robot.brake()
    if (first?.path === 'robot.drive' && second?.path === 'wait' && third?.path === 'robot.brake') {
      const direction = this.driveDirection(first.args.positional);
      const amount =
        direction && second.args.positional.length === 1
          ? this.unscaled(second.args.positional[0]!, 1000, 'mp_move', 'AMOUNT')
          : undefined;
      if (direction && amount) {
        return {
          blocks: [
            {
              type: 'mp_move',
              fields: { DIRECTION: direction, UNIT: 'SECONDS' },
              inputs: { AMOUNT: amount },
            },
          ],
          used: 3,
        };
      }
    }
    // show picture for seconds: hub.display.icon([...]); wait(ms); hub.display.off()
    if (
      first?.path === 'hub.display.icon' &&
      second?.path === 'wait' &&
      third?.path === 'hub.display.off'
    ) {
      const picture =
        first.args.positional.length === 1 ? this.picture(first.args.positional[0]!, false) : null;
      const seconds =
        picture && second.args.positional.length === 1
          ? this.unscaled(second.args.positional[0]!, 1000, 'mp_light_show_for', 'SECONDS')
          : undefined;
      if (picture && seconds) {
        return {
          blocks: [
            {
              type: 'mp_light_show_for',
              fields: { PICTURE: picture },
              inputs: { SECONDS: seconds },
            },
          ],
          used: 3,
        };
      }
    }
    // A controller block for several motors: controller_power = ...; then one line per motor.
    const assign = nodes[i];
    // switch on: switch_value = ...; then if switch_value == ...: ... elif ...
    if (assign?.name === 'AssignStatement') {
      const [target, op, value, extra] = parts(assign);
      if (target && op && value && !extra && src.of(target) === SWITCH_VALUE) {
        const next = nodes[i + 1];
        const block = next?.name === 'IfStatement' ? this.switchBlock(value, next) : undefined;
        if (block !== undefined) return { blocks: block ? [block] : [], used: 2 };
        this.fail(
          assign,
          sentenceText('{name} is set by the “switch on” block, just before its if … elif.', {
            name: SWITCH_VALUE,
          }),
        );
        return { blocks: [], used: 1 };
      }
    }
    if (assign?.name === 'AssignStatement') {
      const [target, op, value, extra] = parts(assign);
      if (target && op && value && !extra && src.of(target) === 'controller_power') {
        const source = this.controllerSource(value);
        const motors: MotorChoice[] = [];
        let index = i + 1;
        for (
          let line = callAt(index);
          line?.path === 'run_motor_with_controller';
          line = callAt(index)
        ) {
          const choice = this.controllerMotor(line.args.positional, true);
          if (!choice || choice.power !== null) break;
          motors.push(choice.motor);
          index += 1;
        }
        if (source && motors.length >= 2) {
          return {
            blocks: [
              { type: 'mp_ctrl_motor', fields: { SOURCE: source, MOTORS: formatMotorSet(motors) } },
            ],
            used: index - i,
          };
        }
        this.fail(
          assign,
          sentenceText('controller_power is set by the “… runs motors” block for several motors.'),
        );
        return { blocks: [], used: 1 };
      }
    }
    return null;
  }

  /**
   * Motor blocks with more motors (⊕, ADR 0010 amendment of 2026-11-29):
   * - "run for": [`motors_amount = …`], one `run_angle(…, wait=False)` or
   *   `run_time(…, wait=False)` per motor, then `wait_for_motors(…)` with the same motors;
   * - "start" and "stop": one `run(…)` or `brake()` per motor. The same lines are also blocks of
   *   one motor each, so they become one block only when the tab had such a block with ⊕ motors.
   */
  private severalMotors(
    nodes: readonly SyntaxNode[],
    i: number,
    callAt: (index: number) => CallLine | null,
  ): { blocks: BlockState[]; used: number } | null {
    const src = this.src;
    const motorCall = (index: number) => {
      const line = callAt(index);
      const path = line?.path.split('.');
      if (!line || line.args.unsupported || path?.length !== 2) return null;
      const device = this.simpleDevice(path[0]!);
      return device?.kind === 'Motor' ? { ...line, port: device.port, method: path[1]! } : null;
    };

    // motor … run for, with more motors
    let start = i;
    let shared: SyntaxNode | null = null;
    const assign = nodes[i];
    if (assign?.name === 'AssignStatement') {
      const [target, op, value, extra] = parts(assign);
      if (target && op && value && !extra && src.of(target) === MOTORS.amount) {
        shared = value;
        start = i + 1;
      }
    }
    const noWait = (line: NonNullable<ReturnType<typeof motorCall>>) =>
      (line.method === 'run_angle' || line.method === 'run_time') &&
      line.args.positional.length === 2 &&
      line.args.keywords.size === 1 &&
      src.of(line.args.keywords.get('wait')!) === 'False';
    const first = motorCall(start);
    if (shared || (first && noWait(first))) {
      const method = first?.method;
      const choices: MotorChoice[] = [];
      let amount: SyntaxNode | null = shared;
      let index = start;
      for (let line = motorCall(index); line; line = motorCall(index)) {
        if (!noWait(line) || line.method !== method) break;
        if (choices.some((choice) => choice.port === line.port)) break;
        const [speedNode, amountNode] = line.args.positional;
        const speed = this.sign(speedNode!);
        if (this.speedPort(speed.node) !== line.port) break;
        // run_time turns the other way with -speed; run_angle with a negative angle.
        const signed = method === 'run_time' ? null : this.sign(amountNode!);
        if (speed.negative && signed) break;
        const value = signed ? signed.node : amountNode!;
        if (shared) {
          if (src.of(value) !== MOTORS.amount) break;
        } else if (!amount) {
          amount = value;
        } else if (src.compact(value) !== src.compact(amount)) {
          break;
        }
        choices.push({ port: line.port, reverse: signed ? signed.negative : speed.negative });
        index += 1;
      }
      const end = callAt(index);
      const named =
        end?.path === MOTORS.wait && end.args.keywords.size === 0 && !end.args.unsupported
          ? end.args.positional.map((node) => src.of(node)).sort()
          : null;
      const expected = choices.map((choice) => portDeviceName('Motor', choice.port)).sort();
      if (method && amount && choices.length > 0 && named?.join() === expected.join()) {
        const block = this.motorsRunFor(method, amount, choices);
        return { blocks: block ? [block] : [], used: index + 1 - i };
      }
      this.fail(
        nodes[i]!,
        sentenceText(
          'A motor block with more motors (⊕) writes one run_angle(…, wait=False) or run_time(…, wait=False) for each motor, with the same amount{amount}, then {wait}(…) with the same motors.',
          { amount: shared ? ` (${MOTORS.amount})` : '', wait: MOTORS.wait },
        ),
      );
      return { blocks: [], used: 1 };
    }

    // motor … start, motor … stop, with more motors
    for (const [type, method] of [
      ['mp_motor_start', 'run'],
      ['mp_motor_stop_simple', 'brake'],
    ] as const) {
      const choices: MotorChoice[] = [];
      for (let line = motorCall(i); line; line = motorCall(i + choices.length)) {
        if (line.method !== method || line.args.keywords.size > 0) break;
        if (choices.some((choice) => choice.port === line.port)) break;
        const args = line.args.positional;
        if (method === 'brake') {
          if (args.length !== 0) break;
          choices.push({ port: line.port, reverse: false });
          continue;
        }
        const speed = args.length === 1 ? this.sign(args[0]!) : null;
        if (!speed || this.speedPort(speed.node) !== line.port) break;
        choices.push({ port: line.port, reverse: speed.negative });
      }
      // The most lines that make a block this tab has, else all of them when the tab has such a
      // block with ⊕ motors.
      const turns = method === 'run';
      for (let count = choices.length; count >= 2; count -= 1) {
        const block = motorsBlock(type, choices.slice(0, count), turns);
        if (this.ctx.signatures.has(signatureOf(block))) return { blocks: [block], used: count };
      }
      if (choices.length >= 2 && this.ctx.signatures.has(moreMotorsMark(type))) {
        return { blocks: [motorsBlock(type, choices, turns)], used: choices.length };
      }
    }
    return null;
  }

  /** "motor … run for" with more motors, in rotations or degrees as the tab had it. */
  private motorsRunFor(
    method: string,
    amount: SyntaxNode,
    choices: readonly MotorChoice[],
  ): BlockState | null {
    const type = 'mp_motor_run_for';
    const motors = motorsBlock(type, choices, true);
    const make = (unit: string, input: InputState): BlockState => ({
      ...motors,
      fields: { ...motors.fields, UNIT: unit },
      inputs: { AMOUNT: input },
    });
    if (method === 'run_time') {
      const seconds = this.unscaled(amount, 1000, type, 'AMOUNT');
      if (seconds === undefined)
        return this.fail(
          amount,
          sentenceText(
            'Blocks run motors for seconds: write the time in ms as a number, or seconds * 1000.',
          ),
        );
      return seconds ? make('SECONDS', seconds) : null;
    }
    const literal = this.src.number(amount);
    const rotations = this.unscaled(amount, 360, type, 'AMOUNT');
    const degrees = this.input(amount, type, 'AMOUNT');
    if (rotations === null || !degrees) return null;
    const options: BlockState[] = [];
    if (
      (literal === null && rotations) ||
      (literal !== null && literal !== 0 && literal % 360 === 0)
    ) {
      options.push(make('ROTATIONS', rotations!));
    }
    options.push(make('DEGREES', degrees));
    return this.choose(options);
  }

  /** FORWARD or BACKWARD from `robot.drive(robot.settings()[0], 0)` (or `-robot...`). */
  private driveDirection(args: readonly SyntaxNode[]): string | null {
    if (args.length !== 2 || this.src.number(args[1]!) !== 0) return null;
    const speed = this.src.compact(args[0]!);
    if (speed === `${ROBOT.robot}.settings()[0]`) return 'FORWARD';
    if (speed === `-${ROBOT.robot}.settings()[0]`) return 'BACKWARD';
    return null;
  }

  /**
   * "move … until … sees …" (ADR 0021): `drive_until_line(colour_sensor_d, 1)`, or
   * `drive_until_color(colour_sensor_d, -1, Color.RED)` for a colour; 1 is forward, -1 backward.
   */
  private moveUntil(
    expression: SyntaxNode,
    color: boolean,
    args: readonly SyntaxNode[],
  ): BlockState | null {
    const colors = LINE_TARGETS.filter((target) => target !== 'LINE');
    const usage = color
      ? sentenceText(
          '“move … until … sees” a colour writes {code}(colour_sensor_d, 1, Color.RED): a colour sensor by its port, 1 forward or -1 backward, then the colour.',
          { code: LINE_NAMES.untilColor },
        )
      : sentenceText(
          '“move … until … sees the line” writes {code}(colour_sensor_d, 1): a colour sensor by its port, then 1 forward or -1 backward.',
          { code: LINE_NAMES.untilLine },
        );
    if (args.length !== (color ? 3 : 2)) return this.fail(expression, usage);
    const device = this.simpleDevice(this.src.of(args[0]!));
    if (device?.kind !== 'ColorSensor') return this.fail(args[0]!, usage);
    const way = this.src.number(args[1]!);
    if (way !== 1 && way !== -1) {
      return this.fail(args[1]!, sentenceText('The direction is 1 (forward) or -1 (backward).'));
    }
    let target = 'LINE';
    if (color) {
      const value = this.enumValue(args[2], 'Color', 'mp_move_until', 'TARGET');
      if (!value || value === 'LINE') {
        return this.fail(
          args[2]!,
          sentenceText(
            'The block looks for Color.{colours} or {last}. For black, look for the line: {code}(…).',
            {
              colours: colors.slice(0, -1).join(', '),
              last: colors.at(-1)!,
              code: LINE_NAMES.untilLine,
            },
          ),
        );
      }
      target = value;
    }
    return {
      type: 'mp_move_until',
      fields: { DIRECTION: way === 1 ? 'FORWARD' : 'BACKWARD', PORT: device.port, TARGET: target },
    };
  }

  /**
   * "follow the line" (ADR 0021, D8): `follow_line(colour_sensor_d, 1, 300)`, or
   * `follow_line_until(colour_sensor_d, 1, colour_sensor_c)`; 1 is the line's left edge, -1 its
   * right.
   */
  private followLine(
    expression: SyntaxNode,
    until: boolean,
    args: readonly SyntaxNode[],
  ): BlockState | null {
    const usage = until
      ? sentenceText(
          '“follow the line … until … sees the line” writes {code}(colour_sensor_d, 1, colour_sensor_c): the colour sensor that follows, 1 its left edge or -1 its right, then the colour sensor that looks for the crossing line.',
          { code: LINE_NAMES.followUntil },
        )
      : sentenceText(
          '“follow the line” writes {code}(colour_sensor_d, 1, 300): a colour sensor by its port, 1 the line’s left edge or -1 its right, then how far in mm.',
          { code: LINE_NAMES.follow },
        );
    if (args.length !== 3) return this.fail(expression, usage);
    const device = this.simpleDevice(this.src.of(args[0]!));
    if (device?.kind !== 'ColorSensor') return this.fail(args[0]!, usage);
    const edge = this.src.number(args[1]!);
    if (edge !== 1 && edge !== -1) {
      return this.fail(
        args[1]!,
        sentenceText('The edge is 1 (the line’s left edge) or -1 (its right edge).'),
      );
    }
    const EDGE = edge === 1 ? 'LEFT' : 'RIGHT';
    if (until) {
      const other = this.simpleDevice(this.src.of(args[2]!));
      if (other?.kind !== 'ColorSensor') return this.fail(args[2]!, usage);
      return {
        type: 'mp_follow_line_until',
        fields: { PORT: device.port, EDGE, STOP_PORT: other.port },
      };
    }
    const mm = this.input(args[2]!, 'mp_follow_line', 'MM');
    return mm
      ? { type: 'mp_follow_line', fields: { PORT: device.port, EDGE }, inputs: { MM: mm } }
      : null;
  }

  /**
   * "follow the line between …" (ADR 0021, amendment of 2026-11-30):
   * `follow_between(colour_sensor_d, colour_sensor_c, 300)`, or
   * `follow_between_until(colour_sensor_d, colour_sensor_c)`; the colour sensor on the left, the
   * one on the right, then (not for "until") how far in mm.
   */
  private followBetween(
    expression: SyntaxNode,
    until: boolean,
    args: readonly SyntaxNode[],
  ): BlockState | null {
    const usage = until
      ? sentenceText(
          '“follow the line between … until both see a crossing line” writes {code}(colour_sensor_d, colour_sensor_c): the colour sensor on the left of the line, then the one on its right.',
          { code: LINE_NAMES.betweenUntil },
        )
      : sentenceText(
          '“follow the line between …” writes {code}(colour_sensor_d, colour_sensor_c, 300): the colour sensor on the left of the line, the one on its right, then how far in mm.',
          { code: LINE_NAMES.between },
        );
    if (args.length !== (until ? 2 : 3)) return this.fail(expression, usage);
    const left = this.simpleDevice(this.src.of(args[0]!));
    if (left?.kind !== 'ColorSensor') return this.fail(args[0]!, usage);
    const right = this.simpleDevice(this.src.of(args[1]!));
    if (right?.kind !== 'ColorSensor') return this.fail(args[1]!, usage);
    const fields = { LEFT_PORT: left.port, RIGHT_PORT: right.port };
    if (until) return { type: 'mp_follow_between_until', fields };
    const mm = this.input(args[2]!, 'mp_follow_between', 'MM');
    return mm ? { type: 'mp_follow_between', fields, inputs: { MM: mm } } : null;
  }

  /**
   * "line up on the line" (ADR 0021, 14c): `line_up(colour_sensor_d, colour_sensor_c, 1)`; the
   * colour sensor on the left, the one on the right, then 1 forward or -1 backward.
   */
  private lineUp(expression: SyntaxNode, args: readonly SyntaxNode[]): BlockState | null {
    const usage = sentenceText(
      '“line up on the line” writes {code}(colour_sensor_d, colour_sensor_c, 1): the colour sensor on the left, the one on the right, then 1 forward or -1 backward.',
      { code: LINE_NAMES.lineUp },
    );
    if (args.length !== 3) return this.fail(expression, usage);
    const left = this.simpleDevice(this.src.of(args[0]!));
    if (left?.kind !== 'ColorSensor') return this.fail(args[0]!, usage);
    const right = this.simpleDevice(this.src.of(args[1]!));
    if (right?.kind !== 'ColorSensor') return this.fail(args[1]!, usage);
    const way = this.src.number(args[2]!);
    if (way !== 1 && way !== -1) {
      return this.fail(args[2]!, sentenceText('The direction is 1 (forward) or -1 (backward).'));
    }
    return {
      type: 'mp_line_up',
      fields: {
        DIRECTION: way === 1 ? 'FORWARD' : 'BACKWARD',
        LEFT_PORT: left.port,
        RIGHT_PORT: right.port,
      },
    };
  }

  /**
   * "square up on the wall" (ADR 0021, D6): `square_on_wall(-1, 1000)`; -1 is backward, 1 forward,
   * then how long it pushes in ms (the block's seconds × 1000).
   */
  private squareOnWall(expression: SyntaxNode, args: readonly SyntaxNode[]): BlockState | null {
    const usage = sentenceText(
      '“square up on the wall” writes {code}(-1, 1000): -1 backward or 1 forward, then how long it pushes in ms.',
      { code: WALL_NAMES.square },
    );
    if (args.length !== 2) return this.fail(expression, usage);
    const way = this.src.number(args[0]!);
    if (way !== 1 && way !== -1) {
      return this.fail(args[0]!, sentenceText('The direction is -1 (backward) or 1 (forward).'));
    }
    const seconds = this.unscaled(args[1]!, 1000, 'mp_square_wall', 'SECONDS');
    if (seconds === undefined) {
      return this.fail(
        args[1]!,
        sentenceText(
          'The block pushes for seconds: write the time in ms as a number, or seconds * 1000.',
        ),
      );
    }
    return seconds
      ? {
          type: 'mp_square_wall',
          fields: { DIRECTION: way === 1 ? 'FORWARD' : 'BACKWARD' },
          inputs: { SECONDS: seconds },
        }
      : null;
  }

  /** The 5×5 picture of `hub.display.icon([[...], ...])`, as the picture field's value. */
  private picture(node: SyntaxNode, report = true): string | null {
    const fail = (at: SyntaxNode, message: string) => (report ? this.fail(at, message) : null);
    const inner = unwrap(node);
    const rows = inner.name === 'ArrayExpression' ? parts(inner) : [];
    if (rows.length !== MATRIX_SIZE)
      return fail(node, sentenceText('A picture is 5 rows of 5 lights.'));
    const levels: number[] = [];
    for (const row of rows) {
      const cells = row.name === 'ArrayExpression' ? parts(row) : [];
      if (cells.length !== MATRIX_SIZE)
        return fail(row, sentenceText('Each row of a picture has 5 lights.'));
      for (const cell of cells) {
        const value = this.src.number(cell);
        if (value === null || value < 0 || value > 100 || value % 10 !== 0) {
          return fail(cell, sentenceText('Each light is a number from 0 to 100, in steps of 10.'));
        }
        levels.push(value / (100 / MATRIX_LEVELS));
      }
    }
    return matrixFromLevels(levels);
  }

  /** The controller input whose Python is `node` (for "... runs motors"). */
  private controllerSource(node: SyntaxNode): string | null {
    const text = this.src.compact(node);
    for (const option of INPUT_OPTIONS) {
      if (
        fieldOptions('mp_ctrl_motor', 'SOURCE').includes(option.value) &&
        inputCode(option.input).replace(/\s+/g, '') === text
      ) {
        return option.value;
      }
    }
    return null;
  }

  /** One `run_motor_with_controller(slot, motor_c, motor_c_speed, power)` line. */
  private controllerMotor(
    args: readonly SyntaxNode[],
    shared: boolean,
  ): { motor: MotorChoice; power: SyntaxNode | null } | null {
    if (args.length !== 4 || this.src.number(args[0]!) === null) return null;
    const device = this.simpleDevice(this.src.of(args[1]!));
    const port = this.speedPort(args[2]!);
    if (!device || device.kind !== 'Motor' || port !== device.port) return null;
    const power = this.src.compact(args[3]!);
    if (shared) {
      if (power === 'controller_power') return { motor: { port, reverse: false }, power: null };
      if (power === '-controller_power') return { motor: { port, reverse: true }, power: null };
      return null;
    }
    const signed = this.sign(args[3]!);
    return { motor: { port, reverse: signed.negative }, power: signed.node };
  }

  private callStatement(statement: SyntaxNode, expression: SyntaxNode): BlockState | null {
    const src = this.src;
    const call = asCall(src, expression);
    if (!call) {
      return this.fail(
        statement,
        sentenceText(
          'This line does nothing on its own. Blocks are actions, like print(...) or robot.turn(90).',
        ),
      );
    }
    const { positional: args, keywords, unsupported } = call.args;
    if (unsupported) return this.fail(unsupported);
    const path = src.dotted(call.callee);
    if (!path) return this.fail(expression);
    const dotted = path.join('.');
    const noKeywords = () => keywords.size === 0;
    const count = (n: number) => args.length === n && noKeywords();
    const input = (index: number, type: string, name: string) =>
      this.input(args[index]!, type, name);

    // [list].clear() (../lists.ts), and what the list blocks write for any other method of a list.
    if (path.length === 2 && this.isList(path[0]!)) {
      if (path[1] !== 'clear' || !count(0)) return this.fail(expression, this.listNames(path[0]!));
      const list = this.list(unwrap(parts(unwrap(call.callee))[0]!));
      return list ? { type: LIST_BLOCKS.clear, fields: { LIST: { id: list } } } : null;
    }

    switch (dotted) {
      case MOTORS.wait:
        return this.fail(
          expression,
          sentenceText(
            '{wait}(…) ends a “motor … run for” block with more motors (⊕): it comes after one run_angle(…, wait=False) or run_time(…, wait=False) for each of its motors.',
            { wait: MOTORS.wait },
          ),
        );
      case 'print': {
        if (!noKeywords()) return this.fail(expression);
        if (args.length === 0)
          return {
            type: 'mp_print',
            inputs: { VALUE: { shadow: { type: 'text', fields: { TEXT: '' } } } },
          };
        if (args.length === 1) {
          const value = input(0, 'mp_print', 'VALUE');
          return value ? { type: 'mp_print', inputs: { VALUE: value } } : null;
        }
        const label = args.length === 2 ? src.string(args[0]!) : null;
        if (label !== null && label.endsWith(':')) {
          const name = label.slice(0, -1);
          if (cleanPlotLabel(name) !== name) {
            return this.fail(
              args[0]!,
              sentenceText('A plot name uses letters, numbers and _ (no spaces, commas, : or =).'),
            );
          }
          const value = input(1, 'mp_plot', 'VALUE');
          return value
            ? { type: 'mp_plot', fields: { LABEL: name }, inputs: { VALUE: value } }
            : null;
        }
        return this.fail(
          expression,
          sentenceText('Blocks print one value, or plot a name and a value: print("speed:", x).'),
        );
      }
      case 'wait': {
        if (!count(1)) return this.fail(expression);
        const seconds = this.unscaled(args[0]!, 1000, 'mp_wait_seconds', 'SECONDS');
        const time = input(0, 'mp_wait', 'TIME');
        if (seconds === null || !time) return null;
        return this.choose([
          ...(seconds ? [{ type: 'mp_wait_seconds', inputs: { SECONDS: seconds } }] : []),
          { type: 'mp_wait', inputs: { TIME: time } },
        ]);
      }
      case `${ROBOT.robot}.straight`: {
        if (!count(1)) return this.fail(expression);
        const rotations = this.rotations(args[0]!);
        const amount = this.sign(rotations ?? args[0]!);
        const value = this.input(amount.node, 'mp_move', 'AMOUNT');
        if (!value) return null;
        const unit = rotations ? 'ROTATIONS' : 'MM';
        const candidates: BlockState[] = [
          {
            type: 'mp_move',
            fields: { DIRECTION: amount.negative ? 'BACKWARD' : 'FORWARD', UNIT: unit },
            inputs: { AMOUNT: value },
          },
        ];
        if (amount.negative && amount.literal !== null) {
          const forward = this.input(rotations ?? args[0]!, 'mp_move', 'AMOUNT');
          if (forward)
            candidates.push({
              type: 'mp_move',
              fields: { DIRECTION: 'FORWARD', UNIT: unit },
              inputs: { AMOUNT: forward },
            });
        }
        return this.choose(candidates);
      }
      case `${ROBOT.robot}.turn`: {
        if (!count(1)) return this.fail(expression);
        const angle = input(0, 'mp_move_turn', 'ANGLE');
        return angle ? { type: 'mp_move_turn', inputs: { ANGLE: angle } } : null;
      }
      case `${ROBOT.robot}.drive`: {
        const direction = noKeywords() ? this.driveDirection(args) : null;
        return direction
          ? { type: 'mp_move_start', fields: { DIRECTION: direction } }
          : this.fail(expression);
      }
      case `${ROBOT.robot}.brake`:
        return count(0) ? { type: 'mp_move_stop' } : this.fail(expression);
      case 'drive_with_steering': {
        if (!count(1)) return this.fail(expression);
        const steering = input(0, 'mp_move_start_steering', 'STEERING');
        return steering ? { type: 'mp_move_start_steering', inputs: { STEERING: steering } } : null;
      }
      case 'set_movement_speed': {
        if (!count(1)) return this.fail(expression);
        const speed = input(0, 'mp_move_speed', 'SPEED');
        return speed ? { type: 'mp_move_speed', inputs: { SPEED: speed } } : null;
      }
      case LINE_NAMES.untilLine:
      case LINE_NAMES.untilColor:
        return noKeywords()
          ? this.moveUntil(expression, dotted === LINE_NAMES.untilColor, args)
          : this.fail(expression);
      case LINE_NAMES.setLine: {
        if (!count(2)) {
          return this.fail(
            expression,
            sentenceText(
              '“set the line” writes {code}(on the line, on the mat), both in %: for example {code}(10, 90).',
              { code: LINE_NAMES.setLine },
            ),
          );
        }
        const onLine = input(0, 'mp_line_set', 'ON_LINE');
        const onMat = input(1, 'mp_line_set', 'ON_MAT');
        return onLine && onMat
          ? { type: 'mp_line_set', inputs: { ON_LINE: onLine, ON_MAT: onMat } }
          : null;
      }
      case LINE_NAMES.follow:
      case LINE_NAMES.followUntil:
        return noKeywords()
          ? this.followLine(expression, dotted === LINE_NAMES.followUntil, args)
          : this.fail(expression);
      case LINE_NAMES.between:
      case LINE_NAMES.betweenUntil:
        return noKeywords()
          ? this.followBetween(expression, dotted === LINE_NAMES.betweenUntil, args)
          : this.fail(expression);
      case LINE_NAMES.lineUp:
        return noKeywords() ? this.lineUp(expression, args) : this.fail(expression);
      case WALL_NAMES.square:
        return noKeywords() ? this.squareOnWall(expression, args) : this.fail(expression);
      case 'hub.light.on': {
        const color = count(1)
          ? this.enumValue(args[0], 'Color', 'mp_light_button', 'COLOR')
          : null;
        if (!color)
          return this.fail(
            expression,
            sentenceText('The hub light takes a colour, for example hub.light.on(Color.GREEN).'),
          );
        return this.choose([
          { type: 'mp_light_button', fields: { COLOR: color } },
          { type: 'mp_hub_light_on', fields: { COLOR: color } },
        ]);
      }
      case 'hub.light.off':
        return count(0)
          ? this.choose([{ type: 'mp_light_button_off' }, { type: 'mp_hub_light_off' }])
          : this.fail(expression);
      case 'hub.display.icon': {
        if (!count(1)) return this.fail(expression);
        const icon = this.enumValue(args[0], 'Icon', 'mp_hub_display_icon', 'ICON');
        if (icon) return { type: 'mp_hub_display_icon', fields: { ICON: icon } };
        const picture = this.picture(args[0]!);
        return picture ? { type: 'mp_light_show', fields: { PICTURE: picture } } : null;
      }
      case 'hub.display.number': {
        if (!count(1)) return this.fail(expression);
        const number = input(0, 'mp_hub_display_number', 'NUMBER');
        return number ? { type: 'mp_hub_display_number', inputs: { NUMBER: number } } : null;
      }
      case 'hub.display.text': {
        if (!count(1)) return this.fail(expression);
        const simple = this.displayText(args[0]!, 'mp_light_write');
        const detailed = this.displayText(args[0]!, 'mp_hub_display_text');
        return simple && detailed
          ? this.choose([
              { type: 'mp_light_write', inputs: { TEXT: simple } },
              { type: 'mp_hub_display_text', inputs: { TEXT: detailed } },
            ])
          : null;
      }
      case 'hub.display.off':
        return count(0)
          ? this.choose([{ type: 'mp_light_off' }, { type: 'mp_hub_display_off' }])
          : this.fail(expression);
      case 'hub.display.pixel': {
        if (!count(3)) return this.fail(expression);
        const row = src.number(args[0]!);
        const column = src.number(args[1]!);
        // The block writes pixel() only for two plain numbers, and light_at() for the rest, which
        // rounds and checks them: pixel(i, 0, 100) would not be the same program as blocks.
        if (row === null || column === null) {
          return this.fail(
            args[row === null ? 0 : 1]!,
            sentenceText(
              'With a variable or a sum, write {code}(column, row, brightness): the column comes first, and both count from 1.',
              { code: LIGHTS.at },
            ),
          );
        }
        const inRange = (value: number) =>
          Number.isInteger(value) && value >= 0 && value < MATRIX_SIZE;
        if (!inRange(row)) {
          return this.fail(args[0]!, sentenceText('The row is a number from 0 (top) to 4.'));
        }
        if (!inRange(column))
          return this.fail(args[1]!, sentenceText('The column is a number from 0 (left) to 4.'));
        const brightness = input(2, 'mp_light_pixel', 'BRIGHTNESS');
        const place = (value: number): InputState => ({
          shadow: { type: SHADOW.place, fields: { PLACE: String(value + 1) } },
        });
        return brightness
          ? {
              type: 'mp_light_pixel',
              inputs: { COLUMN: place(column), ROW: place(row), BRIGHTNESS: brightness },
            }
          : null;
      }
      case LIGHTS.at: {
        if (!count(3)) {
          return this.fail(
            expression,
            sentenceText(
              '“light column … row … at …” writes {code}(column, row, brightness): for example {code}(3, 1, 100).',
              { code: LIGHTS.at },
            ),
          );
        }
        const column = input(0, 'mp_light_pixel', 'COLUMN');
        const row = input(1, 'mp_light_pixel', 'ROW');
        const brightness = input(2, 'mp_light_pixel', 'BRIGHTNESS');
        return column && row && brightness
          ? {
              type: 'mp_light_pixel',
              inputs: { COLUMN: column, ROW: row, BRIGHTNESS: brightness },
            }
          : null;
      }
      case 'hub.speaker.beep': {
        if (count(0)) return { type: 'mp_sound_beep' };
        if (!count(2)) return this.fail(expression);
        const frequency = src.number(args[0]!);
        const note =
          frequency !== null && NOTE_OPTIONS.some((option) => option[1] === String(frequency));
        const seconds = note
          ? this.unscaled(args[1]!, 1000, 'mp_sound_note', 'SECONDS')
          : undefined;
        const freq = input(0, 'mp_hub_beep', 'FREQUENCY');
        const duration = input(1, 'mp_hub_beep', 'DURATION');
        if (seconds === null || !freq || !duration) return null;
        return this.choose([
          ...(seconds
            ? [
                {
                  type: 'mp_sound_note',
                  fields: { NOTE: String(frequency) },
                  inputs: { SECONDS: seconds },
                },
              ]
            : []),
          { type: 'mp_hub_beep', inputs: { FREQUENCY: freq, DURATION: duration } },
        ]);
      }
      case 'hub.speaker.volume': {
        if (!count(1)) return this.fail(expression);
        const volume = input(0, 'mp_sound_volume', 'VOLUME');
        return volume ? { type: 'mp_sound_volume', inputs: { VOLUME: volume } } : null;
      }
      case 'timer.reset':
        return count(0) ? { type: 'mp_timer_reset' } : this.fail(expression);
      case NAV.start: {
        // "keep track of where I am" (ADR 0027).
        if (!count(3)) {
          return this.fail(
            expression,
            sentenceText(
              '“keep track of where I am” writes {code}(x, y, facing): mm on the mat and degrees, for example {code}(200, 300, 0).',
              { code: NAV.start },
            ),
          );
        }
        const x = input(0, NAV_BLOCKS.start, 'X');
        const y = input(1, NAV_BLOCKS.start, 'Y');
        const facing = input(2, NAV_BLOCKS.start, 'FACING');
        return x && y && facing
          ? { type: NAV_BLOCKS.start, inputs: { X: x, Y: y, FACING: facing } }
          : null;
      }
      case NAV.line: {
        // "a line at x = … mm" (ADR 0027).
        const axis = count(2) ? src.string(args[0]!) : null;
        if (axis !== 'x' && axis !== 'y') {
          return this.fail(
            expression,
            sentenceText(
              '“a line at” writes {up} for a line up the mat, or {across} for one across it.',
              { up: `${NAV.line}('x', 600)`, across: `${NAV.line}('y', 300)` },
            ),
          );
        }
        const at = input(1, NAV_BLOCKS.line, 'AT');
        return at
          ? { type: NAV_BLOCKS.line, fields: { AXIS: axis.toUpperCase() }, inputs: { AT: at } }
          : null;
      }
      case NAV.driveTo: {
        if (!count(2)) {
          return this.fail(
            expression,
            sentenceText('“drive to” writes {code}(x, y), in mm on the mat.', {
              code: NAV.driveTo,
            }),
          );
        }
        const x = input(0, NAV_BLOCKS.driveTo, 'X');
        const y = input(1, NAV_BLOCKS.driveTo, 'Y');
        return x && y ? { type: NAV_BLOCKS.driveTo, inputs: { X: x, Y: y } } : null;
      }
      case NAV.face: {
        if (!count(1)) {
          return this.fail(
            expression,
            sentenceText('“turn to face” writes {code}(degrees): 0 to the right, 90 up.', {
              code: NAV.face,
            }),
          );
        }
        const facing = input(0, NAV_BLOCKS.face, 'FACING');
        return facing ? { type: NAV_BLOCKS.face, inputs: { FACING: facing } } : null;
      }
      case LISTS.add: {
        // "add … to [list]" (../lists.ts); it makes the list if there is none by that name.
        if (!count(2)) {
          return this.fail(
            expression,
            sentenceText('“add … to” writes {code}(route, 90): the list, then the thing to add.', {
              code: LISTS.add,
            }),
          );
        }
        const list = this.list(args[0]!, true);
        const value = input(1, LIST_BLOCKS.add, 'VALUE');
        return list && value
          ? { type: LIST_BLOCKS.add, fields: { LIST: { id: list } }, inputs: { VALUE: value } }
          : null;
      }
      case LISTS.set: {
        if (!count(3)) {
          return this.fail(
            expression,
            sentenceText(
              '“set item … of … to …” writes {code}(route, 1, 90): the list, the place, then the thing. The first place is 1.',
              { code: LISTS.set },
            ),
          );
        }
        const list = this.list(args[0]!);
        const place = input(1, LIST_BLOCKS.set, 'PLACE');
        const value = input(2, LIST_BLOCKS.set, 'VALUE');
        return list && place && value
          ? {
              type: LIST_BLOCKS.set,
              fields: { LIST: { id: list } },
              inputs: { PLACE: place, VALUE: value },
            }
          : null;
      }
      case LISTS.takeFirst:
      case LISTS.takeLast:
      case LISTS.item:
        return this.fail(
          expression,
          sentenceText(
            '{code}(…) gives a thing: keep it in a variable, for example place = {call}.',
            {
              code: dotted,
              call: src.of(expression),
            },
          ),
        );
      case `${RADIO.radio}.broadcast`: {
        // "send message" (ADR 0026, D3).
        if (!count(1))
          return this.fail(
            expression,
            sentenceText('radio.broadcast(…) sends one word or number.'),
          );
        const message = input(0, MESSAGE_BLOCKS.send, 'MESSAGE');
        return message ? { type: MESSAGE_BLOCKS.send, inputs: { MESSAGE: message } } : null;
      }
      case 'drive_with_controller': {
        const style = count(1) ? src.string(args[0]!) : null;
        const value = style === null ? undefined : DRIVE_STYLES[style];
        return value
          ? { type: 'mp_ctrl_drive', fields: { STYLE: value } }
          : this.fail(expression, sentenceText('Drive with "one stick", "tank" or "racing".'));
      }
      case 'controller_rumble': {
        const duration = count(2) ? src.number(args[0]!) : null;
        const times = count(2) ? src.number(args[1]!) : null;
        const kind = Object.entries(RUMBLES).find(
          ([, rumble]) => rumble.duration === duration && rumble.count === times,
        )?.[0];
        return kind
          ? { type: 'mp_ctrl_rumble', fields: { KIND: kind } }
          : this.fail(
              expression,
              sentenceText(
                'The rumble block shakes short (150, 1), long (500, 1) or twice (150, 2).',
              ),
            );
      }
      case 'run_motor_with_controller': {
        const line = noKeywords() ? this.controllerMotor(args, false) : null;
        const source = line?.power ? this.controllerSource(line.power) : null;
        return line && source
          ? {
              type: 'mp_ctrl_motor',
              fields: { SOURCE: source, MOTORS: formatMotorSet([line.motor]) },
            }
          : this.fail(expression);
      }
      default:
        break;
    }
    if (path.length === 2) {
      const motor = this.motorStatement(expression, path[0]!, path[1]!, args, keywords);
      if (motor !== undefined) return motor;
    }
    return this.functionCall(expression, path, args, keywords);
  }

  /** `x * math.pi * WHEEL_DIAMETER_MM`: the x, or `null`. */
  private rotations(node: SyntaxNode): SyntaxNode | null {
    const outer = unwrap(node);
    if (outer.name !== 'BinaryExpression') return null;
    const [left, op, right] = parts(outer);
    if (
      !left ||
      !op ||
      !right ||
      this.src.of(op) !== '*' ||
      this.src.of(right) !== ROBOT.wheelDiameter
    )
      return null;
    const inner = unwrap(left);
    if (inner.name !== 'BinaryExpression') return null;
    const [amount, op2, pi] = parts(inner);
    if (!amount || !op2 || !pi || this.src.of(op2) !== '*' || this.src.compact(pi) !== 'math.pi')
      return null;
    return amount;
  }

  /** The text input of "write" blocks: `str(x)` is x; text in quotes stays text. */
  private displayText(node: SyntaxNode, type: string): InputState | null {
    const call = asCall(this.src, node);
    if (
      call &&
      this.src.dotted(call.callee)?.join('.') === 'str' &&
      call.args.positional.length === 1
    ) {
      const inner = call.args.positional[0]!;
      const shadow = shadowFor(type, 'TEXT');
      const block = this.value(inner);
      return block ? { ...(shadow ? { shadow } : {}), block } : null;
    }
    return this.input(node, type, 'TEXT');
  }

  /** Statements of a motor: simple (`motor_a`) or set up (`arm`); `undefined` if not a motor. */
  private motorStatement(
    expression: SyntaxNode,
    device: string,
    method: string,
    args: readonly SyntaxNode[],
    keywords: ReadonlyMap<string, SyntaxNode>,
  ): BlockState | null | undefined {
    const simple = this.simpleDevice(device);
    if (simple) {
      if (simple.kind === 'Motor' && method === 'run_until_stalled') {
        return this.untilStalled(expression, simple.port, args, keywords);
      }
      if (simple.kind !== 'Motor' || keywords.size > 0) return this.fail(expression);
      const port = simple.port;
      const speedOf = (node: SyntaxNode | undefined) => {
        if (!node) return null;
        const signed = this.sign(node);
        return this.speedPort(signed.node) === port ? signed.negative : null;
      };
      switch (method) {
        case 'run_angle': {
          if (args.length !== 2 || speedOf(args[0]) !== false) break;
          const signed = this.sign(args[1]!);
          const direction = signed.negative ? 'COUNTERCLOCKWISE' : 'CLOCKWISE';
          const rotations = this.unscaled(signed.node, 360, 'mp_motor_run_for', 'AMOUNT');
          const degrees = this.input(signed.node, 'mp_motor_run_for', 'AMOUNT');
          if (rotations === null || !degrees) return null;
          const literalRotations =
            signed.literal !== null && signed.literal !== 0 && signed.literal % 360 === 0;
          const isScaled = signed.literal === null && rotations;
          const options: BlockState[] = [];
          const make = (unit: string, amount: InputState) => ({
            type: 'mp_motor_run_for',
            fields: { PORT: port, DIRECTION: direction, UNIT: unit },
            inputs: { AMOUNT: amount },
          });
          if (isScaled || literalRotations) options.push(make('ROTATIONS', rotations!));
          options.push(make('DEGREES', degrees));
          return this.choose(options);
        }
        case 'run_time': {
          const negative = args.length === 2 ? speedOf(args[0]) : null;
          if (negative === null) break;
          const seconds = this.unscaled(args[1]!, 1000, 'mp_motor_run_for', 'AMOUNT');
          if (seconds === undefined)
            return this.fail(
              args[1]!,
              sentenceText(
                'Blocks run a motor for seconds: write the time in ms as a number, or seconds * 1000.',
              ),
            );
          return seconds
            ? {
                type: 'mp_motor_run_for',
                fields: {
                  PORT: port,
                  DIRECTION: negative ? 'COUNTERCLOCKWISE' : 'CLOCKWISE',
                  UNIT: 'SECONDS',
                },
                inputs: { AMOUNT: seconds },
              }
            : null;
        }
        case 'run': {
          const negative = args.length === 1 ? speedOf(args[0]) : null;
          if (negative === null) break;
          return {
            type: 'mp_motor_start',
            fields: { PORT: port, DIRECTION: negative ? 'COUNTERCLOCKWISE' : 'CLOCKWISE' },
          };
        }
        case 'brake':
          if (args.length === 0) return { type: 'mp_motor_stop_simple', fields: { PORT: port } };
          break;
        case 'reset_angle':
          if (args.length === 1 && this.src.number(args[0]!) === 0) {
            return { type: 'mp_motor_reset_position', fields: { PORT: port } };
          }
          break;
        case 'run_target': {
          if (args.length !== 2 || speedOf(args[0]) !== false) break;
          const angle = this.input(args[1]!, 'mp_motor_run_to', 'ANGLE');
          return angle
            ? { type: 'mp_motor_run_to', fields: { PORT: port }, inputs: { ANGLE: angle } }
            : null;
        }
        default:
          break;
      }
      return this.fail(
        expression,
        sentenceText(
          'The motor blocks write {device}.{method}(...) with {device}_speed. Set up a motor in the “set up” block to use other values.',
          { device, method },
        ),
      );
    }
    const known = this.ctx.devices.get(device);
    if (!known) return undefined;
    if (known.type !== 'Motor') {
      return this.fail(
        expression,
        sentenceText('“{name}” is a {device}, not a motor.', {
          name: shownName(device, this.ctx.names),
          device: sentenceText(DEVICES[known.type].label),
        }),
      );
    }
    const motor = { MOTOR: { id: known.id } };
    const options = (): Record<string, string> | null => {
      const fields: Record<string, string> = { THEN: 'HOLD', WAIT: 'TRUE' };
      for (const [key, value] of keywords) {
        if (key === 'then') {
          const then = this.enumValue(value, 'Stop', 'mp_motor_run_angle', 'THEN');
          if (!then)
            return this.fail(value, sentenceText('then= is Stop.HOLD, Stop.BRAKE or Stop.COAST.'));
          fields.THEN = then;
        } else if (key === 'wait') {
          const text = this.src.of(value);
          if (text !== 'True' && text !== 'False')
            return this.fail(value, sentenceText('wait= is True or False.'));
          fields.WAIT = text === 'True' ? 'TRUE' : 'FALSE';
        } else {
          return this.fail(value);
        }
      }
      return fields;
    };
    const two = (type: string, second: string) => {
      if (args.length !== 2) return this.fail(expression);
      const fields = options();
      const speed = this.input(args[0]!, type, 'SPEED');
      const other = this.input(args[1]!, type, second);
      return fields && speed && other
        ? { type, fields: { ...motor, ...fields }, inputs: { SPEED: speed, [second]: other } }
        : null;
    };
    const plain = (type: string, input: string) => {
      if (args.length !== 1 || keywords.size > 0) return this.fail(expression);
      const value = this.input(args[0]!, type, input);
      return value ? { type, fields: motor, inputs: { [input]: value } } : null;
    };
    switch (method) {
      case 'run':
        return plain('mp_motor_run', 'SPEED');
      case 'run_angle':
        return two('mp_motor_run_angle', 'ANGLE');
      case 'run_target':
        return two('mp_motor_run_target', 'TARGET');
      case 'run_time':
        return two('mp_motor_run_time', 'TIME');
      case 'dc':
        return plain('mp_motor_dc', 'DUTY');
      case 'reset_angle':
        return plain('mp_motor_reset_angle', 'ANGLE');
      case 'stop':
      case 'brake':
      case 'hold':
        return args.length === 0 && keywords.size === 0
          ? { type: 'mp_motor_stop', fields: { ...motor, MODE: method } }
          : this.fail(expression);
      default:
        return this.fail(
          expression,
          withGuess(
            sentenceText('A motor has no block for .{method}().', { method }),
            method,
            MOTOR_METHODS,
          ),
        );
    }
  }

  /**
   * "motor … run … until it stalls" (ADR 0020):
   * `motor_c.run_until_stalled(motor_c_speed, then=Stop.HOLD, duty_limit=40)`, with
   * -motor_c_speed the other way.
   */
  private untilStalled(
    expression: SyntaxNode,
    port: PortName,
    args: readonly SyntaxNode[],
    keywords: ReadonlyMap<string, SyntaxNode>,
  ): BlockState | null {
    const device = portDeviceName('Motor', port);
    const shape = sentenceText(
      'The “until it stalls” block writes {device}.run_until_stalled({device}_speed, then=Stop.HOLD, duty_limit={strength}), with -{device}_speed to turn the other way.',
      { device, strength: STALL_STRENGTH_DEFAULT },
    );
    const speed = args.length === 1 ? this.sign(args[0]!) : null;
    if (!speed || this.speedPort(speed.node) !== port) return this.fail(expression, shape);
    const then = keywords.get('then');
    const strength = keywords.get('duty_limit');
    const other = [...keywords.keys()].find((key) => key !== 'then' && key !== 'duty_limit');
    if (other) return this.fail(keywords.get(other)!, shape);
    if (!then || this.src.dotted(then)?.join('.') !== 'Stop.HOLD') {
      return this.fail(then ?? expression, shape);
    }
    if (!strength) return this.fail(expression, shape);
    const value = this.src.number(strength);
    if (value === null || !Number.isInteger(value) || value < 1 || value > 100) {
      return this.fail(
        strength,
        sentenceText('The strength, duty_limit=, is a whole number from 1 to 100.'),
      );
    }
    return {
      type: 'mp_motor_run_until_stalled',
      fields: {
        PORT: port,
        DIRECTION: speed.negative ? 'COUNTERCLOCKWISE' : 'CLOCKWISE',
        STRENGTH: value,
      },
    };
  }

  private functionCall(
    expression: SyntaxNode,
    path: readonly string[],
    args: readonly SyntaxNode[],
    keywords: ReadonlyMap<string, SyntaxNode>,
  ): BlockState | null {
    let ref: FunctionRef | undefined;
    if (path.length === 1) {
      ref = this.ctx.ownFunctions.get(path[0]!);
      if (!ref && this.ctx.mainFunctions.has(path[0]!)) {
        return this.fail(
          expression,
          sentenceText('“{name}” is in the main tab. Other tabs cannot use main’s functions.', {
            name: path[0]!,
          }),
        );
      }
    } else if (path.length === 2) {
      ref = this.ctx.otherFunctions.get(path[0]!)?.get(path[1]!);
      if (!ref && this.ctx.otherFunctions.has(path[0]!)) {
        return this.fail(
          expression,
          sentenceText('The tab “{tab}” has no function called “{name}”.', {
            tab: path[0]!,
            name: path[1]!,
          }),
        );
      }
    }
    if (!ref) {
      const wanted = path.join('.');
      const known = [
        ...KNOWN_CALLS,
        ...this.ctx.ownFunctions.keys(),
        ...[...this.ctx.otherFunctions].flatMap(([tab, byName]) =>
          [...byName.keys()].map((name) => `${tab}.${name}`),
        ),
      ];
      const guess = closest(wanted, known);
      if (guess)
        return this.fail(
          expression,
          sentenceText('There is no block for {name}(). Did you mean {guess}()?', {
            name: wanted,
            guess,
          }),
        );
      return path.length === 1
        ? this.fail(
            expression,
            sentenceText('There is no block or function called “{name}”.', { name: wanted }),
          )
        : this.fail(expression, sentenceText('There is no block for {name}().', { name: wanted }));
    }
    if (keywords.size > 0)
      return this.fail(
        expression,
        sentenceText('Give a function its values in order, without names.'),
      );
    if (args.length !== ref.inputs.length) {
      const names = ref.inputs.map((input) => input.own).join(', ');
      const n = ref.inputs.length;
      return this.fail(
        expression,
        n === 0
          ? sentenceText('“{name}” takes 0 values.', { name: ref.own })
          : n === 1
            ? sentenceText('“{name}” takes 1 value ({names}).', { name: ref.own, names })
            : sentenceText('“{name}” takes {n} values ({names}).', { name: ref.own, n, names }),
      );
    }
    const inputs: Record<string, InputState> = {};
    for (const [index, input] of ref.inputs.entries()) {
      const value = this.input(args[index]!, FUNCTION_BLOCKS.call, 'ARG');
      if (!value) return null;
      const shadow: BlockState = { type: 'math_number', fields: { NUM: 0 } };
      const literal = this.src.number(args[index]!);
      inputs[`ARG_${input.id}`] =
        literal !== null
          ? { shadow: { ...shadow, fields: { NUM: literal } } }
          : { shadow, ...value };
    }
    return {
      type: FUNCTION_BLOCKS.call,
      fields: { FUNC: ref.id },
      extraState: { name: ref.own, inputs: savedInputs(ref) },
      inputs,
    };
  }

  private assign(node: SyntaxNode): BlockState | null {
    const src = this.src;
    const children = parts(node);
    if (
      children.filter((child) => child.name === 'AssignOp').length !== 1 ||
      children.length !== 3
    ) {
      return this.fail(node, sentenceText('Set one variable at a time: x = 1.'));
    }
    const [target, , value] = children as [SyntaxNode, SyntaxNode, SyntaxNode];
    // motor_a_speed = motor_a.control.limits()[0] * 50 // 100
    const port = this.speedPort(target);
    if (port) {
      const percent = this.speedPercent(value, port);
      if (!percent) return null;
      return { type: 'mp_motor_set_speed', fields: { PORT: port }, inputs: { SPEED: percent } };
    }
    const shared = this.sharedTarget(target);
    if (shared) {
      const set = this.input(value, SHARED_BLOCKS.set, 'VALUE');
      return set
        ? { type: SHARED_BLOCKS.set, fields: { VAR: { id: shared } }, inputs: { VALUE: set } }
        : null;
    }
    if (target.name === 'MemberExpression' && src.dotted(target)?.[0] === 'setup') {
      return this.fail(
        target,
        sentenceText('There is no shared variable “{name}”. Create it under Variables first.', {
          name: src.dotted(target)![1]!,
        }),
      );
    }
    if (target.name !== 'VariableName') {
      return this.fail(target, sentenceText('Blocks set a variable by its name: x = 1.'));
    }
    if (unwrap(value).name === 'ArrayExpression') {
      // route = [] or [90, -90]: a list is made empty by its first block.
      const name = src.of(target);
      return this.fail(
        node,
        sentenceText(
          'A list starts empty, and {add}({name}, 90) puts a thing in it. {name}.clear() empties it again.',
          { name, add: LISTS.add },
        ),
      );
    }
    const variable = this.variable(target, true);
    const set = this.input(value, 'variables_set', 'VALUE');
    return variable && set
      ? { type: 'variables_set', fields: { VAR: { id: variable } }, inputs: { VALUE: set } }
      : null;
  }

  /** `motor_a.control.limits()[0] * P // 100`: the P, as the speed block's input. */
  private speedPercent(value: SyntaxNode, port: PortName): InputState | null {
    const fail = () =>
      this.fail(
        value,
        sentenceText(
          'The “set motor speed” block writes motor_{port}.control.limits()[0] * 50 // 100.',
          { port: port.toLowerCase() },
        ),
      );
    const outer = unwrap(value);
    if (outer.name !== 'BinaryExpression') return fail();
    const [product, div, hundred] = parts(outer);
    if (
      !product ||
      !div ||
      !hundred ||
      this.src.of(div) !== '//' ||
      this.src.number(hundred) !== 100
    )
      return fail();
    const inner = unwrap(product);
    if (inner.name !== 'BinaryExpression') return fail();
    const [limits, times, percent] = parts(inner);
    if (!limits || !times || !percent || this.src.of(times) !== '*') return fail();
    if (this.src.compact(limits) !== `motor_${port.toLowerCase()}.control.limits()[0]`)
      return fail();
    return this.input(percent, 'mp_motor_set_speed', 'SPEED');
  }

  private update(node: SyntaxNode): BlockState | null {
    const [target, op, value] = parts(node);
    if (!target || !op || !value) return this.fail(node);
    const operator = this.src.of(op);
    let delta: InputState | null;
    const type = this.sharedTarget(target) ? SHARED_BLOCKS.change : 'math_change';
    if (operator === '+=') {
      delta = this.input(value, type, 'DELTA');
    } else if (operator === '-=' && this.src.number(value) !== null) {
      const shadow = shadowFor(type, 'DELTA') ?? { type: 'math_number', fields: { NUM: 0 } };
      delta = { shadow: { ...shadow, fields: { NUM: -this.src.number(value)! } } };
    } else {
      return this.fail(op, sentenceText('The “change by” block adds: x += 1 (or x -= a number).'));
    }
    if (!delta) return null;
    const shared = this.sharedTarget(target);
    if (shared)
      return {
        type: SHARED_BLOCKS.change,
        fields: { VAR: { id: shared } },
        inputs: { DELTA: delta },
      };
    if (target.name !== 'VariableName') return this.fail(target);
    const variable = this.variable(target, true);
    return variable
      ? { type: 'math_change', fields: { VAR: { id: variable } }, inputs: { DELTA: delta } }
      : null;
  }

  private ifStatement(node: SyntaxNode): BlockState | null {
    const children = parts(node);
    const inputs: Record<string, InputState> = {};
    let branch = 0;
    let hasElse = false;
    let ok = true;
    const orphans: string[] = [];
    for (let i = 0; i < children.length; i += 1) {
      const word = children[i]!.name;
      if (word === 'if' || word === 'elif') {
        const condition = children[i + 1];
        const body = children[i + 2];
        if (!condition || body?.name !== 'Body') return this.fail(node);
        const value = this.input(condition, 'controls_if', `IF${branch}`);
        if (!value) ok = false;
        else inputs[`IF${branch}`] = value;
        const { blocks, orphans: left } = this.bodyAndOrphans(body);
        orphans.push(...left);
        const statement = statementInput(blocks);
        if (statement) inputs[`DO${branch}`] = statement;
        branch += 1;
        i += 2;
      } else if (word === 'else') {
        const body = children[i + 1];
        if (body?.name !== 'Body') return this.fail(node);
        hasElse = true;
        const { blocks, orphans: left } = this.bodyAndOrphans(body);
        orphans.push(...left);
        const statement = statementInput(blocks);
        if (statement) inputs.ELSE = statement;
        i += 1;
      }
    }
    if (!ok) return null;
    const elseIfCount = branch - 1;
    const block: BlockState = {
      type: 'controls_if',
      ...(elseIfCount > 0 || hasElse
        ? {
            extraState: {
              ...(elseIfCount > 0 ? { elseIfCount } : {}),
              ...(hasElse ? { hasElse: true } : {}),
            },
          }
        : {}),
      inputs,
    };
    addComment(block, orphans);
    return block;
  }

  /**
   * "switch on" (../switch.ts): the value it checks and an if … elif … else whose every test is
   * `switch_value == case`. `undefined` when the if is not that shape.
   */
  private switchBlock(value: SyntaxNode, chainNode: SyntaxNode): BlockState | null | undefined {
    const src = this.src;
    const children = parts(chainNode);
    // The shape first, so an if that is not a switch is read as one.
    const tests: SyntaxNode[] = [];
    for (let i = 0; i < children.length; i += 1) {
      const word = children[i]!.name;
      if (word === 'if' || word === 'elif') {
        const test = unwrap(children[i + 1] ?? chainNode);
        const [left, op, right, extra] = test.name === 'BinaryExpression' ? parts(test) : [];
        if (!left || !op || !right || extra || src.of(left) !== SWITCH_VALUE || src.of(op) !== '==')
          return undefined;
        if (children[i + 2]?.name !== 'Body') return undefined;
        tests.push(right);
        i += 2;
      } else if (word === 'else') {
        i += 1;
      }
    }
    if (tests.length < MIN_CASES || tests.length > MAX_CASES) return undefined;

    const inputs: Record<string, InputState> = {};
    let ok = true;
    if (src.of(unwrap(value)) !== 'None') {
      const checked = this.input(value, SWITCH_BLOCK, 'VALUE');
      if (checked) inputs.VALUE = checked;
      else ok = false;
    }
    for (const [index, test] of tests.entries()) {
      const slot = this.switchCase(test);
      if (slot === null) ok = false;
      else if (slot) inputs[`CASE${index}`] = slot;
    }
    const orphans: string[] = [];
    let branch = 0;
    for (let i = 0; i < children.length; i += 1) {
      const word = children[i]!.name;
      const body = word === 'else' ? children[i + 1] : children[i + 2];
      if (word !== 'if' && word !== 'elif' && word !== 'else') continue;
      const { blocks, orphans: left } = this.bodyAndOrphans(body);
      orphans.push(...left);
      const statement = statementInput(blocks);
      if (statement) inputs[word === 'else' ? 'ELSE' : `DO${branch}`] = statement;
      if (word === 'else') i += 1;
      else {
        branch += 1;
        i += 2;
      }
    }
    if (!ok) return null;
    const block: BlockState = {
      type: SWITCH_BLOCK,
      extraState: { cases: tests.length },
      inputs,
    };
    addComment(block, orphans);
    return block;
  }

  /**
   * A case of "switch on", as ⊕ makes them: a number, a text or a colour fills a shadow; anything
   * else is a block. `undefined` for an empty case (None), `null` when it cannot be read.
   */
  private switchCase(node: SyntaxNode): InputState | null | undefined {
    const src = this.src;
    const inner = unwrap(node);
    if (src.of(inner) === 'None') return undefined;
    const literal = src.number(inner);
    if (literal !== null) return { shadow: { type: 'math_number', fields: { NUM: literal } } };
    const text = inner.name === 'String' ? src.string(inner) : null;
    if (text !== null) return { shadow: { type: 'text', fields: { TEXT: text } } };
    const color = this.enumValue(inner, 'Color', COLOR_VALUE_BLOCK, 'COLOR');
    if (color) return { shadow: { type: COLOR_VALUE_BLOCK, fields: { COLOR: color } } };
    const block = this.value(inner);
    return block ? { block } : null;
  }

  private forStatement(node: SyntaxNode): BlockState | null {
    const children = parts(node);
    if (children.some((child) => child.name === 'else'))
      return this.fail(node, sentenceText('There is no block for for … else.'));
    const [, target, , iterable, body] = children;
    const call = iterable ? asCall(this.src, iterable) : null;
    const each = this.forEach(node, target, iterable, body);
    if (each !== undefined) return each;
    if (
      !target ||
      target.name !== 'VariableName' ||
      !call ||
      this.src.dotted(call.callee)?.join('.') !== 'range' ||
      call.args.positional.length !== 1 ||
      body?.name !== 'Body'
    ) {
      return this.fail(
        node,
        sentenceText(
          'Blocks repeat with for count in range(4):, or once for each thing in a list with for item in list(route):.',
        ),
      );
    }
    // range(int(x)) when the number of times is not a number in the code.
    let times = call.args.positional[0]!;
    const toInt = asCall(this.src, times);
    if (
      toInt &&
      this.src.dotted(toInt.callee)?.join('.') === 'int' &&
      toInt.args.positional.length === 1
    ) {
      times = toInt.args.positional[0]!;
    }
    const count = this.input(times, 'controls_repeat_ext', 'TIMES');
    this.loops += 1;
    const { blocks, orphans } = this.bodyAndOrphans(body);
    this.loops -= 1;
    if (!count) return null;
    const statement = statementInput(blocks);
    const block: BlockState = {
      type: 'controls_repeat_ext',
      inputs: { TIMES: count, ...(statement ? { DO: statement } : {}) },
    };
    addComment(block, orphans);
    return block;
  }

  /**
   * "for each [item] in [list]" (../lists.ts): `for item in list(route):`, or without `list( )`,
   * which the block writes so the blocks inside may change the list. `undefined`: another loop.
   */
  private forEach(
    node: SyntaxNode,
    target: SyntaxNode | undefined,
    iterable: SyntaxNode | undefined,
    body: SyntaxNode | undefined,
  ): BlockState | null | undefined {
    if (!iterable) return undefined;
    const call = asCall(this.src, iterable);
    const copied = call !== null && this.src.dotted(call.callee)?.join('.') === 'list';
    if (!copied && iterable.name !== 'VariableName') return undefined;
    if (copied && (call.args.positional.length !== 1 || call.args.keywords.size > 0)) {
      return this.fail(
        node,
        sentenceText('Blocks go through a list with for item in list(route):.'),
      );
    }
    if (target?.name !== 'VariableName' || body?.name !== 'Body') {
      return this.fail(
        node,
        sentenceText('Blocks go through a list with for item in list(route):.'),
      );
    }
    const list = this.list(copied ? unwrap(call.args.positional[0]!) : iterable);
    const input = this.inputs?.get(this.src.of(target));
    const item = input
      ? this.fail(
          target,
          sentenceText('“{name}” is an input. Use another name for the thing.', {
            name: this.src.of(target),
          }),
        )
      : this.ctx.shared.has(this.src.of(target))
        ? this.fail(
            target,
            sentenceText('“{name}” is shared. Use a variable of this tab here.', {
              name: shownName(this.src.of(target), this.ctx.names),
            }),
          )
        : this.variable(target, true);
    this.loops += 1;
    const { blocks, orphans } = this.bodyAndOrphans(body);
    this.loops -= 1;
    if (!list || !item) return null;
    const statement = statementInput(blocks);
    const block: BlockState = {
      type: LIST_BLOCKS.each,
      fields: { ITEM: { id: item }, LIST: { id: list } },
      ...(statement ? { inputs: { DO: statement } } : {}),
    };
    addComment(block, orphans);
    return block;
  }

  /** `while`: repeat forever, wait until, or repeat while / until. */
  private whileStatement(node: SyntaxNode): BlockState | null {
    const children = parts(node);
    const [, condition, body, extra] = children;
    if (!condition || body?.name !== 'Body' || extra) {
      return this.fail(node, sentenceText('There is no block for while … else.'));
    }
    // In a program that runs with run_task, a loop's first line `await wait(0)` gives the other
    // places a turn: the generator writes it where it is needed (../async-python.ts).
    let inside = statements(body).filter((each) => each.name !== 'PassStatement');
    if (inside[0] && this.src.compact(inside[0]) === 'awaitwait(0)') inside = inside.slice(1);
    this.loops += 1;
    const beforeBody = this.problems.length;
    const blocks = this.body(inside, { from: body.from, to: body.to });
    const afterBody = this.problems.length;
    const orphans = this.orphans;
    this.orphans = [];
    this.loops -= 1;
    const statement = statementInput(blocks);
    const loopBody: Record<string, InputState> = statement ? { DO: statement } : {};
    const candidates: BlockState[] = [];
    let waitsOnly = false;
    if (this.src.of(condition) === 'True') {
      candidates.push({ type: 'mp_forever', ...(statement ? { inputs: loopBody } : {}) });
    }
    const inner = unwrap(condition);
    const [notWord, negated] = parts(inner);
    if (inner.name === 'UnaryExpression' && notWord && negated && this.src.of(notWord) === 'not') {
      // wait until: while not condition: wait(10), awaited in a program that runs with run_task
      const waits = statements(body).map((each) => this.src.compact(each));
      waitsOnly = waits.length === 1 && ['wait(10)', 'awaitwait(10)'].includes(waits[0]!);
      // "wait until message …" (ADR 0026, D3): while not radio.observe(…) == message: wait(10)
      const message = waitsOnly ? this.messageWait(negated) : null;
      if (message) candidates.push(message);
      if (waitsOnly) {
        const value = this.input(negated, 'mp_wait_until', 'CONDITION');
        if (value) candidates.push({ type: 'mp_wait_until', inputs: { CONDITION: value } });
      }
      const until = this.input(negated, 'controls_whileUntil', 'BOOL');
      if (until) {
        candidates.push({
          type: 'controls_whileUntil',
          fields: { MODE: 'UNTIL' },
          inputs: { BOOL: until, ...loopBody },
        });
      }
    }
    const whileValue = this.input(condition, 'controls_whileUntil', 'BOOL');
    if (whileValue) {
      candidates.push({
        type: 'controls_whileUntil',
        fields: { MODE: 'WHILE' },
        inputs: { BOOL: whileValue, ...loopBody },
      });
    }
    if (candidates.length === 0) return null;
    const chosen = this.choose(candidates);
    // A "wait until" block writes its own `wait(10)`: in a Learn level that gives no wait block,
    // that line is not a block the child used, so what was said about it is taken back.
    if (waitsOnly && !chosen.inputs?.DO) this.problems.splice(beforeBody, afterBody - beforeBody);
    addComment(chosen, orphans);
    return chosen;
  }

  /**
   * "at the same time" (../tasks.ts): its places, each `async def part_1(): …`, then
   * `await multitask(part_1(), part_2())`, with `race=True` for "until the first one finishes".
   */
  private tasksBlock(
    nodes: readonly SyntaxNode[],
    i: number,
  ): { blocks: BlockState[]; used: number } {
    const src = this.src;
    const defs: SyntaxNode[] = [];
    for (let j = i; nodes[j] && isAsyncDef(nodes[j]!); j += 1) defs.push(nodes[j]!);
    const shape = sentenceText(
      'A place of “at the same time” is async def {place}(): …, followed by the others and then await multitask({place}(), …).',
      { place: PLACE },
    );
    const used = defs.length + 1;
    const fail = (node: SyntaxNode, message = shape) => {
      this.fail(node, message);
      return { blocks: [], used };
    };
    const names = defs.map((def) => src.of(def.getChild('VariableName') ?? def));
    const next = nodes[i + defs.length];
    const expression = next?.name === 'ExpressionStatement' ? parts(next)[0] : undefined;
    const call = expression?.name === 'AwaitExpression' ? asCall(src, expression) : null;
    if (!next || !call || src.dotted(call.callee)?.join('.') !== 'multitask') {
      // Without multitask after them, the defs alone are what is wrong.
      this.fail(defs[0]!, shape);
      return { blocks: [], used: defs.length };
    }
    const { positional, keywords, unsupported } = call.args;
    if (unsupported) return fail(unsupported);
    const started = positional.map((arg) => {
      const inner = asCall(src, arg);
      const name = inner ? src.dotted(inner.callee) : null;
      return inner && inner.args.positional.length === 0 && inner.args.keywords.size === 0
        ? name?.join('.')
        : undefined;
    });
    if (started.length !== names.length || started.some((name, index) => name !== names[index])) {
      return fail(
        next,
        sentenceText('multitask(…) starts each place once, in order: {places}.', {
          places: names.map((name) => `${name}()`).join(', '),
        }),
      );
    }
    if (names.length < MIN_PARTS || names.length > MAX_PARTS) {
      return fail(
        next,
        sentenceText('“at the same time” has {min} to {max} places.', {
          min: MIN_PARTS,
          max: MAX_PARTS,
        }),
      );
    }
    const race = keywords.get('race');
    const otherKeyword = [...keywords.keys()].find((key) => key !== 'race');
    if (otherKeyword || (race && !['True', 'False'].includes(src.of(race)))) {
      return fail(
        next,
        sentenceText('multitask(…) takes race=True for “until the first one finishes”.'),
      );
    }
    const inputs: Record<string, InputState> = {};
    const orphans: string[] = [];
    const savedLoops = this.loops;
    this.loops = 0;
    for (const [index, def] of defs.entries()) {
      const body = def.getChild('Body');
      if (!body) continue;
      let inside = statements(body).filter((each) => each.name !== 'PassStatement');
      // `global` lines come from the blocks.
      while (inside[0]?.name === 'ScopeStatement' && src.of(inside[0]).startsWith('global')) {
        inside = inside.slice(1);
      }
      // A place cut short stops its motors: try: … except GeneratorExit: ….stop(); raise
      const cutShort = inside.length === 1 ? this.cutShort(inside[0]!) : null;
      if (cutShort) inside = cutShort;
      const blocks = this.body(inside, { from: body.from, to: body.to });
      orphans.push(...this.orphans);
      this.orphans = [];
      const statement = statementInput(blocks);
      if (statement) inputs[`DO${index}`] = statement;
    }
    this.loops = savedLoops;
    const block: BlockState = {
      type: TASKS_BLOCK,
      fields: { MODE: race && src.of(race) === 'True' ? 'RACE' : 'ALL' },
      extraState: { parts: names.length },
      ...(Object.keys(inputs).length > 0 ? { inputs } : {}),
    };
    addComment(block, orphans);
    return { blocks: [block], used };
  }

  /**
   * A "when" block (../events.ts): `async def when_1():` holding `while True:`, and in it
   * `while not question: await wait(10)`, its blocks, then `while question: await wait(10)`.
   * Its `global` lines come from the blocks.
   */
  whenBlock(def: SyntaxNode): BlockState | null {
    const src = this.src;
    const shape = sentenceText(
      'A “when” block is async def {prefix}1(): with while True: in it, then while not (question): await wait({ms}), its blocks, and while (question): await wait({ms}).',
      { prefix: WHEN_PREFIX, ms: WHEN_POLL_MS },
    );
    const body = def.getChild('Body');
    let inside = body ? statements(body).filter((each) => each.name !== 'PassStatement') : [];
    while (inside[0]?.name === 'ScopeStatement' && src.of(inside[0]).startsWith('global')) {
      inside = inside.slice(1);
    }
    const loop = inside[0];
    const [, forever, loopBody, extra] = loop ? parts(loop) : [];
    if (
      inside.length !== 1 ||
      loop?.name !== 'WhileStatement' ||
      !forever ||
      src.of(forever) !== 'True' ||
      loopBody?.name !== 'Body' ||
      extra
    ) {
      return this.fail(def, shape);
    }
    let steps = statements(loopBody).filter((each) => each.name !== 'PassStatement');
    if (steps[0] && src.compact(steps[0]) === 'awaitwait(0)') steps = steps.slice(1);
    // `while question: await wait(10)` gives its question, or null.
    const waitsWhile = (node: SyntaxNode | undefined): SyntaxNode | null => {
      if (node?.name !== 'WhileStatement') return null;
      const [, condition, waitBody, more] = parts(node);
      if (!condition || waitBody?.name !== 'Body' || more) return null;
      const waits = statements(waitBody).map((each) => src.compact(each));
      return waits.length === 1 &&
        [`wait(${WHEN_POLL_MS})`, `awaitwait(${WHEN_POLL_MS})`].includes(waits[0]!)
        ? condition
        : null;
    };
    const until = waitsWhile(steps[0]);
    const release = steps.length >= 2 ? waitsWhile(steps[steps.length - 1]) : null;
    const negated = until ? unwrap(until) : null;
    const [notWord, question, more] = negated ? parts(negated) : [];
    if (
      !release ||
      negated?.name !== 'UnaryExpression' ||
      !notWord ||
      src.of(notWord) !== 'not' ||
      !question ||
      more
    ) {
      return this.fail(def, shape);
    }
    if (src.compact(unwrap(question)) !== src.compact(unwrap(release))) {
      return this.fail(
        release,
        sentenceText(
          'The last loop of a “when” block waits while its question is still true: while {question}:',
          { question: src.of(unwrap(question)) },
        ),
      );
    }
    const condition = this.input(question, WHEN_BLOCK, 'CONDITION');
    if (!condition) return null;
    // Its blocks are not in a loop, though their Python is: "break" has nothing to leave.
    const savedLoops = this.loops;
    this.loops = 0;
    const blocks = this.body(steps.slice(1, -1), { from: loopBody.from, to: loopBody.to });
    this.loops = savedLoops;
    const orphans = this.orphans;
    this.orphans = [];
    const next = chain(blocks);
    const block: BlockState = {
      type: WHEN_BLOCK,
      inputs: { CONDITION: condition },
      ...(next ? { next: { block: next } } : {}),
    };
    addComment(block, orphans);
    return block;
  }

  /** The statements of `try: … except GeneratorExit: ….stop(); raise`, or null. */
  private cutShort(node: SyntaxNode): SyntaxNode[] | null {
    if (node.name !== 'TryStatement') return null;
    const src = this.src;
    const [, body, exceptWord, error, handler, extra] = parts(node);
    if (
      extra ||
      body?.name !== 'Body' ||
      handler?.name !== 'Body' ||
      !exceptWord ||
      src.of(exceptWord) !== 'except' ||
      !error ||
      src.of(error) !== 'GeneratorExit'
    ) {
      return null;
    }
    const handled = statements(handler).map((each) => src.compact(each));
    const stops = handled.slice(0, -1).every((line) => /^[A-Za-z_]\w*\.stop\(\)$/.test(line));
    return handled[handled.length - 1] === 'raise' && stops
      ? statements(body).filter((each) => each.name !== 'PassStatement')
      : null;
  }

  /** `radio.observe(RADIO_HEAR_CHANNEL) == message`: "wait until message", or null. */
  private messageWait(condition: SyntaxNode): BlockState | null {
    const inner = unwrap(condition);
    if (inner.name !== 'BinaryExpression') return null;
    const [left, op, right, extra] = parts(inner);
    if (!left || !op || !right || extra || this.src.of(op) !== '==') return null;
    if (this.src.compact(left) !== `${RADIO.radio}.observe(${RADIO.hear})`) return null;
    const value = this.input(right, MESSAGE_BLOCKS.wait, 'MESSAGE');
    return value ? { type: MESSAGE_BLOCKS.wait, inputs: { MESSAGE: value } } : null;
  }

  /** A `def`: the define block, with its inputs and body. */
  define(node: SyntaxNode, ref: FunctionRef): BlockState {
    const body = node.getChild('Body');
    let nodes = body ? statements(body) : [];
    // `global` lines come from the blocks; skip them at the start.
    while (nodes[0]?.name === 'ScopeStatement' && this.src.of(nodes[0]).startsWith('global'))
      nodes = nodes.slice(1);
    nodes = nodes.filter((each) => each.name !== 'PassStatement');
    this.inputs = new Map(ref.inputs.map((input) => [input.name, input]));
    const saved = this.loops;
    this.loops = 0;
    const blocks = this.body(nodes, body ? { from: body.from, to: body.to } : null);
    const orphans = this.orphans;
    this.orphans = [];
    this.loops = saved;
    this.inputs = null;
    const statement = statementInput(blocks);
    const block: BlockState = {
      type: FUNCTION_BLOCKS.define,
      id: ref.id,
      fields: {
        NAME: ref.own,
        ...Object.fromEntries(ref.inputs.map((input) => [`INPUT_${input.id}`, input.own])),
      },
      ...(ref.inputs.length > 0 ? { extraState: { inputs: savedInputs(ref) } } : {}),
      ...(statement ? { inputs: { DO: statement } } : {}),
    };
    addComment(block, orphans);
    return block;
  }
}
