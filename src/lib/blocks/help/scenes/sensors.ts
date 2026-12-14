/**
 * The help pictures of the sensors, the timer, the hub's button and tilt, and setting devices up (../draw.ts; the maintainer's ask of 2026-12-14). Not drawn yet:
 * these blocks' cards show their words only until this group draws them.
 *
 * Blocks this group pictures: mp_sensor_pressed, mp_sensor_color, mp_sensor_reflection, mp_sensor_distance, mp_sensor_force, mp_hub_tilt, mp_hub_button, mp_color_sees, mp_color_reflection, mp_color_ambient, mp_ultrasonic_distance, mp_force_pressed, mp_force_touched, mp_force_force, mp_timer, mp_timer_reset, mp_setup, mp_setup_motor, mp_setup_color_sensor, mp_setup_ultrasonic_sensor, mp_setup_force_sensor.
 */
import type { GroupScene, SceneGroup } from '../types';

type SensorsScene = GroupScene & { readonly group: 'sensors' };

export const SENSORS: SceneGroup<SensorsScene> = {
  name: 'sensors',
  types: [],
  pick: () => null,
  draw: () => undefined,
};
