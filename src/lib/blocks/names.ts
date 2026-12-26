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

/** The list blocks (./lists.ts, ADR 0041). */
export const LIST_BLOCKS = {
  add: 'mp_list_add',
  each: 'mp_list_each',
  item: 'mp_list_item',
  count: 'mp_list_count',
  take: 'mp_list_take',
  set: 'mp_list_set',
  clear: 'mp_list_clear',
} as const;

/**
 * Names the list blocks define in Python (./lists.ts, ADR 0041): the helpers, which count from 1 and say what
 * went wrong in a sentence, and the most one list holds, in Config (hub code rule 3).
 */
export const LISTS = {
  max: 'LIST_MAX',
  stop: 'list_stop',
  place: 'list_place',
  add: 'list_add',
  item: 'list_item',
  set: 'list_set',
  takeFirst: 'list_take_first',
  takeLast: 'list_take_last',
} as const;

/** A list is a Blockly variable of this type, as a shared variable is one of the type "shared". */
export const LIST_VARIABLE_TYPE = 'list';

/** The list the blocks name until a child makes one (as a new function is `my_function`). */
export const DEFAULT_LIST_NAME = 'my_list';

/** The main tab's id (./tabs.ts; other tabs get a random id when they are made). */
export const MAIN_TAB_ID = 'main';
