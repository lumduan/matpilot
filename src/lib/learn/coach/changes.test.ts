import { describe, expect, it } from 'vitest';
import { levelTrials } from '../level';
import type { BlockState } from '../program';
import { ALL_LEVELS } from '../projects';
import { menusIn, numbersIn } from './blocks';
import { otherChoices, otherWay } from './changes';
import { couldHelp } from './test-coach';

/**
 * Blocks the helper cannot change in their own line. It still tries them in another place, left
 * out and put in, where the child can do so.
 */
const PLAIN: readonly string[] = [
  // Nothing on their line to change; an "if" has its two ways changed over.
  'controls_if',
  'mp_at_once',
  'mp_forever',
  'mp_light_button_off',
  'mp_move_stop',
  'mp_stop_program',
  'mp_wait_until',
  'mp_when',
  // Values that stand in another block: the numbers beside them are that block's.
  'math_number',
  'mp_func_input',
  'mp_nav_where',
  'mp_sensor_color',
  'mp_sensor_distance',
  'mp_sensor_pressed',
  'mp_sensor_reflection',
  'mp_timer',
  'variables_get',
  // Not covered: how the controller drives, a light, steering, and where "Where am I" starts.
  'mp_ctrl_drive',
  'mp_light_button',
  'mp_move_start_steering',
  'mp_nav_face',
  'mp_nav_start',
];

describe('the changes tried on a block (ADR 0039, Consequences)', () => {
  // A new block on a level: give it its small changes and its idea, or say here that it has none.
  it('are there for every block these levels give, or the block is listed', () => {
    const silent = new Set<string>();
    const able = new Set<string>();
    for (const level of ALL_LEVELS.filter(couldHelp)) {
      const offered = level.blocks.flatMap((item) => menusIn(item as unknown as BlockState));
      for (const item of level.blocks) {
        const block = item as unknown as BlockState;
        const found =
          numbersIn(block).length +
          otherWay(block).length +
          levelTrials(level).flatMap((trial) => otherChoices(block, offered, trial)).length;
        (found > 0 ? able : silent).add(block.type);
      }
    }
    expect([...silent].filter((type) => !able.has(type)).sort()).toEqual([...PLAIN].sort());
  });
});
