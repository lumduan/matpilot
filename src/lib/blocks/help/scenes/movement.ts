/**
 * The help pictures of the Movement blocks beyond the first ones (following and finding lines, squaring on a wall, steering, stopping, speed, the robot's motors and wheels) and the Where am I blocks (../draw.ts; the maintainer's ask of 2026-12-14). Not drawn yet:
 * these blocks' cards show their words only until this group draws them.
 *
 * Blocks this group pictures: mp_line_set, mp_follow_line, mp_follow_line_until, mp_follow_between, mp_follow_between_until, mp_line_up, mp_square_wall, mp_move_stalled, mp_move_start_steering, mp_move_stop, mp_move_speed, mp_move_motors, mp_move_wheels, mp_nav_start, mp_nav_line, mp_nav_where, mp_nav_drive_to, mp_nav_face.
 */
import type { GroupScene, SceneGroup } from '../types';

type MovementScene = GroupScene & { readonly group: 'movement' };

export const MOVEMENT: SceneGroup<MovementScene> = {
  name: 'movement',
  types: [],
  pick: () => null,
  draw: () => undefined,
};
