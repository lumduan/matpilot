/**
 * Saved programs made by an earlier page, brought up to date before they load, so a block type
 * that no longer exists does not stop the whole program from opening.
 *
 * - "motors … run for", "motors … start" and "motors … stop" (`mp_motors_*`, on the site for a few
 *   hours on 2026-11-29, PR #61) became ⊕ on "motor … run for", "motor … start" and "motor …
 *   stop" the same day, at the maintainer's request (ADR 0010, amendment of 2026-11-29). Their
 *   motors keep their ports, order and directions.
 */
import type * as Blockly from 'blockly/core';
import { parseMotorSet } from './fields/port';
import { motorsState } from './more-motors';

type State = Blockly.serialization.blocks.State;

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

/** A saved workspace (Blockly's JSON) with every block brought up to date. */
export function upgradeWorkspace<T extends object>(workspace: T): T {
  const blocks = (workspace as { blocks?: { blocks?: unknown } }).blocks;
  if (!blocks || !Array.isArray(blocks.blocks)) return workspace;
  return {
    ...workspace,
    blocks: { ...blocks, blocks: (blocks.blocks as State[]).map(upgradeBlock) },
  };
}
