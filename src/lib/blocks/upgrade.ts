/**
 * Saved programs made by an earlier page, brought up to date before they load, so a block type
 * that no longer exists does not stop the whole program from opening.
 *
 * - "motors … run for", "motors … start" and "motors … stop" (`mp_motors_*`, on the site for a few
 *   hours on 2026-11-29, PR #61) became ⊕ on "motor … run for", "motor … start" and "motor …
 *   stop" the same day, at the maintainer's request (ADR 0010, amendment of 2026-11-29). Their
 *   motors keep their ports, order and directions.
 * - "light column … row … at …" (`mp_light_pixel`) had its column and row as two lists in the block
 *   itself until 2026-12-26; they are inputs now, so a variable or a sum can go in, each holding a
 *   list of its own (ADR 0010, amendment of 2026-12-26). The same light keeps its place.
 *
 * Before that, a saved program is checked against {@link LOAD_LIMITS}, and refused
 * (`RefusedProgram`) as a program Blockly cannot load is; so is one with a block of
 * {@link HELPER_BLOCKS}. What the generator cannot take, and no page writes, is made safe: a
 * comment that is no text, and half a character (a lone surrogate) in any text or name. What a file
 * says about a block's own pictures ({@link PICTURE_FIELDS}) is left out.
 */
import type * as Blockly from 'blockly/core';
import { parseMotorSet } from './fields/port';
import { motorsState } from './more-motors';
import { SHADOW } from './names';

type State = Blockly.serialization.blocks.State;

/**
 * How big a saved program may be when it loads (a security review, 2026-12-22). Blockly makes what
 * a block's saved state asks for, and a file can ask for anything: Blockly's own "if" makes one
 * input per `elseIfCount`, and "make a list with" and "join" one per `itemCount` (blockly 13.5.0,
 * `blocks/logic.ts`, `blocks/lists.ts`, `blocks/text.ts`: `loadExtraState`, then `updateShape_`),
 * taking the count as it is. From a file of about 200 bytes, an "if" of 16,000 parts took 18 s to
 * open and a far larger count ran the tab out of memory; blocks put 2,000 deep inside each other
 * took 12 s. A Learn progress file or a backup keeps a level's program as it is, so such a program
 * hung that level each time it was opened. A count must be a whole number in range. A program
 * made on the page is far inside these limits; a made level's are tighter still
 * (../learn/own-blocks.ts).
 */
export const LOAD_LIMITS = {
  /** Parts of one block: an "if"'s "else if"s, or the items of "make a list with" or "join". */
  parts: 1000,
  /**
   * Blocks in one tab, each of those parts counted as a block; and in all the tabs of a file that is
   * opened (./count-blocks.ts), or ten full tabs froze the page together (2027-01-02).
   */
  blocks: 5000,
  /** Blocks inside blocks: one in an input is one deeper; the block under another is as deep. */
  depth: 100,
} as const;

/** The extra state of Blockly's own blocks that makes one input per part. */
const PART_COUNTS = ['elseIfCount', 'itemCount'] as const;

/**
 * The blocks Blockly puts in the little workspace of a block's gear bubble, to choose its parts
 * (blockly 13.5.0, `blocks/logic.ts`, `blocks/lists.ts`, `blocks/text.ts`, `blocks/procedures.ts`).
 * They are never part of a program, and no Python is made from them.
 */
export const HELPER_BLOCKS: ReadonlySet<string> = new Set([
  'controls_if_if',
  'controls_if_elseif',
  'controls_if_else',
  'lists_create_with_container',
  'lists_create_with_item',
  'text_create_join_container',
  'text_create_join_item',
  'procedures_mutatorcontainer',
  'procedures_mutatorarg',
]);

/**
 * The pictures on a block that have a name, for the block to find them by: ⊕ and ⊖. Blockly saves
 * neither (blockly 13.5.0, `core/field_image.ts`: no `SERIALIZABLE`), but takes what a file has under
 * any field's name, here the address of a picture. A name on this list is a picture's on every block
 * that has it, or what a child chose there would be lost: fuzz.test.ts asks them all.
 */
export const PICTURE_FIELDS: ReadonlySet<string> = new Set(['ADD', 'REMOVE']);

/** A saved program that {@link LOAD_LIMITS} refuses, before Blockly makes any of it. */
export class RefusedProgram extends Error {
  constructor(why: string) {
    super(`The program cannot be opened: ${why}.`);
    this.name = 'RefusedProgram';
  }
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * Throws `RefusedProgram` when a tab's saved blocks are past {@link LOAD_LIMITS}, or one of them is
 * no block of a program.
 */
function checkBlocks(tops: readonly unknown[]): void {
  // A list, not recursion: a saved program can be deeper than the call stack.
  const todo: [state: unknown, depth: number][] = tops.map((top) => [top, 0]);
  let blocks = 0;
  for (let next = todo.pop(); next !== undefined; next = todo.pop()) {
    const [state, depth] = next;
    if (!isObject(state)) continue;
    if (depth > LOAD_LIMITS.depth) {
      throw new RefusedProgram(`blocks more than ${LOAD_LIMITS.depth} deep`);
    }
    if (typeof state.type === 'string' && HELPER_BLOCKS.has(state.type)) {
      throw new RefusedProgram(`“${state.type}” is not a block of a program`);
    }
    blocks += 1;
    const extra = state.extraState;
    if (isObject(extra)) {
      for (const key of PART_COUNTS) {
        if (!Object.hasOwn(extra, key)) continue;
        const parts = extra[key];
        if (
          typeof parts !== 'number' ||
          !Number.isInteger(parts) ||
          parts < 0 ||
          parts > LOAD_LIMITS.parts
        ) {
          throw new RefusedProgram(
            `a block's ${key} is not a whole number from 0 to ${LOAD_LIMITS.parts}`,
          );
        }
        blocks += parts;
      }
    }
    if (blocks > LOAD_LIMITS.blocks) {
      throw new RefusedProgram(`more than ${LOAD_LIMITS.blocks} blocks in a tab`);
    }
    if (isObject(state.next)) todo.push([state.next.block, depth], [state.next.shadow, depth]);
    if (isObject(state.inputs)) {
      for (const input of Object.values(state.inputs)) {
        if (!isObject(input)) continue;
        todo.push([input.block, depth + 1], [input.shadow, depth + 1]);
      }
    }
  }
}

const MOTORS_BLOCKS: Readonly<Record<string, { readonly type: string; readonly turns: boolean }>> =
  {
    mp_motors_run_for: { type: 'mp_motor_run_for', turns: true },
    mp_motors_start: { type: 'mp_motor_start', turns: true },
    mp_motors_stop: { type: 'mp_motor_stop_simple', turns: false },
  };

/** The same value with half a character (a lone surrogate) in any of its texts as U+FFFD. */
function wellFormed<T>(value: T): T {
  if (typeof value === 'string') return value.replace(/\p{Surrogate}/gu, '\ufffd') as T;
  if (Array.isArray(value)) return value.map(wellFormed) as T;
  if (!isObject(value)) return value;
  return Object.fromEntries(
    Object.entries(value).map(([key, each]) => [key, wellFormed(each)]),
  ) as T;
}

/** A block's icons with its comment a text: a number as its digits, anything else as none. */
function textComment(icons: unknown): unknown {
  if (!isObject(icons) || !isObject(icons.comment)) return icons;
  const { text } = icons.comment;
  if (typeof text === 'string' || text === undefined) return icons;
  const safe = typeof text === 'number' ? String(text) : '';
  return { ...icons, comment: { ...icons.comment, text: safe } };
}

/**
 * "light column … row …" as saved before 2026-12-26, its column and row in fields, with each in a
 * list in the block's input. What was no light's number loaded as the list's first, 1.
 */
function lightPlaces(state: State): State {
  const { COLUMN, ROW, ...fields } = state.fields as Record<string, unknown>;
  const place = (value: unknown) => ({
    shadow: {
      type: SHADOW.place,
      fields: { PLACE: /^[1-5]$/.test(String(value)) ? String(value) : '1' },
    },
  });
  const { fields: _old, ...rest } = state;
  void _old;
  return {
    ...rest,
    ...(Object.keys(fields).length > 0 ? { fields } : {}),
    // An input the block already has, as this page saves it, is the newer one.
    inputs: { COLUMN: place(COLUMN), ROW: place(ROW), ...state.inputs },
  };
}

function upgradeBlock(state: State): State {
  let out: State = state;
  if (state.icons) out = { ...out, icons: textComment(state.icons) as State['icons'] };
  if (
    isObject(state.fields) &&
    Object.keys(state.fields).some((name) => PICTURE_FIELDS.has(name))
  ) {
    const ours = Object.entries(state.fields).filter(([name]) => !PICTURE_FIELDS.has(name));
    out = { ...out, fields: Object.fromEntries(ours) };
  }
  const motors = MOTORS_BLOCKS[state.type];
  if (motors) {
    const { MOTORS, ...rest } = out.fields ?? {};
    const chosen = parseMotorSet(typeof MOTORS === 'string' ? MOTORS : '');
    const made = motorsState(
      motors.type,
      chosen.length > 0 ? chosen : [{ port: 'C', reverse: false }],
      motors.turns,
    );
    out = { ...out, ...made, fields: { ...rest, ...made.fields } };
    if (!made.extraState) delete out.extraState;
  }
  if (
    state.type === 'mp_light_pixel' &&
    isObject(state.fields) &&
    ('COLUMN' in state.fields || 'ROW' in state.fields)
  ) {
    out = lightPlaces(out);
  }
  if (out.next?.block) out = { ...out, next: { ...out.next, block: upgradeBlock(out.next.block) } };
  if (out.inputs) {
    const inputs: NonNullable<State['inputs']> = {};
    for (const [name, input] of Object.entries(out.inputs)) {
      inputs[name] = {
        ...input,
        ...(input.block ? { block: upgradeBlock(input.block) } : {}),
        ...(input.shadow ? { shadow: upgradeBlock(input.shadow) } : {}),
      };
    }
    out = { ...out, inputs };
  }
  return out;
}

/**
 * A saved workspace (Blockly's JSON) with every block brought up to date. Throws `RefusedProgram`
 * when it is past {@link LOAD_LIMITS} or has a block of {@link HELPER_BLOCKS}.
 */
export function upgradeWorkspace<T extends object>(saved: T): T {
  const tops = (saved as { blocks?: { blocks?: unknown } }).blocks?.blocks;
  if (Array.isArray(tops)) checkBlocks(tops);
  const workspace = wellFormed(saved);
  const blocks = (workspace as { blocks?: { blocks?: unknown } }).blocks;
  if (!blocks || !Array.isArray(blocks.blocks)) return workspace;
  return {
    ...workspace,
    blocks: { ...blocks, blocks: (blocks.blocks as State[]).map(upgradeBlock) },
  };
}
