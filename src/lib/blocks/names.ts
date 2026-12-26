/**
 * Names the block code shares with pages that never show blocks: block types a Learn level's
 * program is written with (../learn/blocks.ts), and the main tab's id. This module imports
 * nothing, so taking a name from it never loads Blockly.
 *
 * Before 2026-12-15 these names lived only in the modules that define their blocks, which import
 * Blockly; reading four of them made the Learn map, the Mats page and the Blocks page load
 * Blockly (645 KB) and the block code with them before anything was pressed (the 2026-12-14
 * review, P2). Those modules now take the names from here, and re-export them, so both imports
 * keep working. `src/app/page-imports.test.ts` keeps the pages that do not need Blockly free of
 * it.
 */

/**
 * Shadow blocks that hold one number: with a picture (a dial, a wheel, a lever), or, for one of the
 * hub's 5 × 5 lights, from a list of 1 to 5 (./simple-definitions.ts).
 */
export const SHADOW = {
  turn: 'mp_turn_angle',
  steering: 'mp_steering',
  percent: 'mp_percent',
  place: 'mp_light_place',
} as const;

/** The Messages blocks (./messages.ts, ADR 0026 D3). */
export const MESSAGE_BLOCKS = {
  send: 'mp_message_send',
  wait: 'mp_message_wait',
  last: 'mp_message_last',
} as const;

/** "at the same time" (./tasks.ts, ADR 0025). */
export const TASKS_BLOCK = 'mp_at_once';

/** "when ⟨question⟩" (./events.ts, ADR 0025 D1 C). */
export const WHEN_BLOCK = 'mp_when';

/** The "Where am I" blocks (./navigator.ts, ADR 0027). */
export const NAV_BLOCKS = {
  start: 'mp_nav_start',
  line: 'mp_nav_line',
  where: 'mp_nav_where',
  driveTo: 'mp_nav_drive_to',
  face: 'mp_nav_face',
} as const;

/** The main tab's id (./tabs.ts; other tabs get a random id when they are made). */
export const MAIN_TAB_ID = 'main';
