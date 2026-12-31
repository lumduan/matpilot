/**
 * The colours of a run's view, the same in 3D (./view3d.ts) and from above (./flat-view.ts), which
 * must not bring the 3D code with it: it is there for when that does not come.
 */

/** The ghost's colour (where the robot thought it was), and its marks' (a line put it right). */
export const GHOST_COLOUR = 0x0284c7;
export const GHOST_MARK_COLOUR = 0xd97706;

/** The rings under the robots of a team, in order: robot A, robot B (ADR 0026). */
export const TEAM_COLOURS: readonly number[] = [0x1f6feb, 0xe8590c, 0x2f9e44, 0x9c36b5];
