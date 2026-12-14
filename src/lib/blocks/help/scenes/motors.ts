/**
 * The help pictures of the motor blocks, simple and Advanced (../draw.ts; the maintainer's ask of 2026-12-14). Not drawn yet:
 * these blocks' cards show their words only until this group draws them.
 *
 * Blocks this group pictures: mp_motor_stop_simple, mp_motor_set_speed, mp_motor_position, mp_motor_reset_position, mp_motor_run_to, mp_motor_run_until_stalled, mp_motor_stalled, mp_motor_run_angle, mp_motor_run_target, mp_motor_run_time, mp_motor_run, mp_motor_dc, mp_motor_stop, mp_motor_reset_angle, mp_motor_angle, mp_motor_speed.
 */
import type { GroupScene, SceneGroup } from '../types';

type MotorsScene = GroupScene & { readonly group: 'motors' };

export const MOTORS: SceneGroup<MotorsScene> = {
  name: 'motors',
  types: [],
  pick: () => null,
  draw: () => undefined,
};
