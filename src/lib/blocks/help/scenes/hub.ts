/**
 * The help pictures of the program's start and its "when" stacks, the hub's lights, display and volume, waiting, doing things at once, stopping, questions of true and false, colours, print and plot (../draw.ts; the maintainer's ask of 2026-12-14). Not drawn yet:
 * these blocks' cards show their words only until this group draws them.
 *
 * Blocks this group pictures: mp_program, mp_when, mp_light_write, mp_light_off, mp_light_pixel, mp_light_button_off, mp_hub_light_on, mp_hub_light_off, mp_hub_display_icon, mp_hub_display_number, mp_hub_display_text, mp_hub_display_off, mp_sound_volume, mp_wait_until, mp_at_once, mp_stop_program, controls_flow_statements, logic_compare, logic_operation, logic_negate, logic_boolean, mp_color, mp_print, mp_plot.
 */
import type { GroupScene, SceneGroup } from '../types';

type HubScene = GroupScene & { readonly group: 'hub' };

export const HUB: SceneGroup<HubScene> = {
  name: 'hub',
  types: [],
  pick: () => null,
  draw: () => undefined,
};
