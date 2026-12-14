/**
 * The help pictures of the controller, messages between robots, numbers and words, variables and blocks of your own (../draw.ts; the maintainer's ask of 2026-12-14). Not drawn yet:
 * these blocks' cards show their words only until this group draws them.
 *
 * Blocks this group pictures: mp_ctrl_use, mp_ctrl_drive, mp_ctrl_motor, mp_ctrl_rumble, mp_ctrl_pressed, mp_ctrl_clicked, mp_ctrl_value, mp_message_send, mp_message_wait, mp_message_last, math_number, math_arithmetic, math_random_int, math_round, math_modulo, text, text_join, variables_set, math_change, variables_get, mp_shared_set, mp_shared_change, mp_shared_get, mp_func_define, mp_func_call, mp_func_input.
 */
import type { GroupScene, SceneGroup } from '../types';

type DataScene = GroupScene & { readonly group: 'data' };

export const DATA: SceneGroup<DataScene> = {
  name: 'data',
  types: [],
  pick: () => null,
  draw: () => undefined,
};
