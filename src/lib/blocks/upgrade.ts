/**
 * Saved programs made by an earlier page, brought up to date before they load, so a block type
 * that no longer exists does not stop the whole program from opening.
 *
 * - "motors … run for", "motors … start" and "motors … stop" (`mp_motors_*`, on the site for a few
 *   hours on 2026-11-29, PR #61) became ⊕ on "motor … run for", "motor … start" and "motor …
 *   stop" the same day, at the maintainer's request (ADR 0010, amendment of 2026-11-29). Their
 *   motors keep their ports, order and directions.
 *
 * Before that, a saved program is checked against {@link LOAD_LIMITS}, and refused
 * (`RefusedProgram`) as a program Blockly cannot load is.
 */
import type * as Blockly from 'blockly/core';
import { parseMotorSet } from './fields/port';
import { motorsState } from './more-motors';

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
  /** Blocks in one tab, each of those parts counted as a block. */
  blocks: 5000,
  /** Blocks inside blocks: one in an input is one deeper; the block under another is as deep. */
  depth: 100,
} as const;

/** The extra state of Blockly's own blocks that makes one input per part. */
const PART_COUNTS = ['elseIfCount', 'itemCount'] as const;

/** A saved program that {@link LOAD_LIMITS} refuses, before Blockly makes any of it. */
export class RefusedProgram extends Error {
  constructor(why: string) {
    super(`The program cannot be opened: ${why}.`);
    this.name = 'RefusedProgram';
  }
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Throws `RefusedProgram` when a tab's saved blocks are past {@link LOAD_LIMITS}. */
function checkLimits(tops: readonly unknown[]): void {
  // A list, not recursion: a saved program can be deeper than the call stack.
  const todo: [state: unknown, depth: number][] = tops.map((top) => [top, 0]);
  let blocks = 0;
  for (let next = todo.pop(); next !== undefined; next = todo.pop()) {
    const [state, depth] = next;
    if (!isObject(state)) continue;
    if (depth > LOAD_LIMITS.depth) {
      throw new RefusedProgram(`blocks more than ${LOAD_LIMITS.depth} deep`);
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
    if (isObject(state.next)) todo.push([state.next.block, depth]);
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

function upgradeBlock(state: State): State {
  let out: State = state;
  const motors = MOTORS_BLOCKS[state.type];
  if (motors) {
    const { MOTORS, ...rest } = state.fields ?? {};
    const chosen = parseMotorSet(typeof MOTORS === 'string' ? MOTORS : '');
    const made = motorsState(
      motors.type,
      chosen.length > 0 ? chosen : [{ port: 'C', reverse: false }],
      motors.turns,
    );
    out = { ...state, ...made, fields: { ...rest, ...made.fields } };
    if (!made.extraState) delete out.extraState;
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
 * when it is past {@link LOAD_LIMITS}.
 */
export function upgradeWorkspace<T extends object>(workspace: T): T {
  const blocks = (workspace as { blocks?: { blocks?: unknown } }).blocks;
  if (!blocks || !Array.isArray(blocks.blocks)) return workspace;
  checkLimits(blocks.blocks as unknown[]);
  return {
    ...workspace,
    blocks: { ...blocks, blocks: (blocks.blocks as State[]).map(upgradeBlock) },
  };
}
