/**
 * The little moving picture in a block's help card (./card.ts; the maintainer's ask of
 * 2026-12-14: "ถ้ามีแอนิเมชันแสดงเล็ก ๆ ด้วยก็จะดีมาก เพราะภาพเคลื่อนไหวสื่อได้ดีกว่าตัวหนังสือ"): which
 * scene a block shows, with its own values, so "turn left 90°" turns the robot left by 90°.
 *
 * Pure: a block is read through `SceneSource`, so this runs and is tested without Blockly
 * (./card.ts reads a Blockly block into one). ./draw.ts draws the scene. A block with no scene
 * yet shows the card's words only.
 */

import { SCENE_GROUPS } from './scenes';
import { numberOr, type GroupScene, type SceneColour, type SceneSource } from './types';

export type { SceneColour, SceneSource } from './types';

/** A scene of the first blocks, drawn by ./draw.ts itself. */
export type BasicScene =
  /**
   * Drives straight: `mm` forward (negative: backward), shown as `amount` (its number and unit as
   * the block has them, "300 mm" or "2 s"; none for wheel turns); `forever` keeps going.
   */
  | {
      readonly kind: 'drive';
      readonly mm: number;
      readonly amount?: string;
      readonly forever?: boolean;
    }
  /** Turns on the spot: degrees, positive to the right (clockwise seen from above). */
  | { readonly kind: 'turn'; readonly degrees: number }
  /** Drives until its colour sensor is over a line or a colour. */
  | { readonly kind: 'until'; readonly colour: SceneColour; readonly backward: boolean }
  /**
   * A motor turns: `turns` rotations, clockwise positive, shown as `amount` ("90°", "2×", "1 s");
   * `forever` keeps turning.
   */
  | {
      readonly kind: 'motor';
      readonly turns: number;
      readonly amount?: string;
      readonly forever?: boolean;
    }
  /** The program waits. */
  | { readonly kind: 'wait'; readonly seconds: number }
  /** Blocks inside run again: `times`, or for ever when null. */
  | { readonly kind: 'repeat'; readonly times: number | null }
  /** A question picks which blocks run. */
  | { readonly kind: 'choose' }
  /** The colour sensor answers whether it sees a colour. */
  | { readonly kind: 'see'; readonly colour: SceneColour }
  /** The distance sensor answers whether something is closer than `mm`. */
  | { readonly kind: 'closer'; readonly mm: number }
  /** The hub's 5×5 lights show a picture (25 brightness digits, base 11). */
  | { readonly kind: 'picture'; readonly matrix: string }
  /** The hub's button lights in a colour. */
  | { readonly kind: 'buttonLight'; readonly colour: SceneColour }
  /** The hub makes a sound. */
  | { readonly kind: 'sound' };

/** Any scene: a first block's, or a group's (./scenes/). */
export type Scene = BasicScene | GroupScene;

/** Roughly how far the course robot goes per wheel turn and per second, for the picture only. */
const MM_PER_ROTATION = 176;
const MM_PER_SECOND = 200;

/** A move's distance in mm from its amount and unit, signed by its direction. */
function moveMm(source: SceneSource): number {
  const amount = numberOr(source.number('AMOUNT'), 100);
  const unit = source.field('UNIT');
  const mm =
    unit === 'ROTATIONS'
      ? amount * MM_PER_ROTATION
      : unit === 'SECONDS'
        ? amount * MM_PER_SECOND
        : amount;
  return source.field('DIRECTION') === 'BACKWARD' ? -mm : mm;
}

/** A motor's turn in rotations from its amount and unit, signed by its direction. */
function motorTurns(source: SceneSource): number {
  const amount = numberOr(source.number('AMOUNT'), 1);
  const unit = source.field('UNIT');
  // Seconds: about a turn a second, at the blocks' usual speed.
  const turns = unit === 'DEGREES' ? amount / 360 : amount;
  return source.field('DIRECTION') === 'COUNTERCLOCKWISE' ? -turns : turns;
}

/** The scene a block shows, or null when it has none yet. */
export function sceneOf(source: SceneSource): Scene | null {
  switch (source.type) {
    case 'mp_move': {
      const amount = numberOr(source.number('AMOUNT'), 100);
      const unit = source.field('UNIT');
      const shown = unit === 'MM' ? `${amount} mm` : unit === 'SECONDS' ? `${amount} s` : undefined;
      return { kind: 'drive', mm: moveMm(source), ...(shown ? { amount: shown } : {}) };
    }
    case 'mp_move_start':
      return {
        kind: 'drive',
        mm: source.field('DIRECTION') === 'BACKWARD' ? -1 : 1,
        forever: true,
      };
    case 'mp_move_turn':
      return { kind: 'turn', degrees: numberOr(source.number('ANGLE'), 90) };
    case 'mp_move_until':
      return {
        kind: 'until',
        colour: source.field('TARGET') ?? 'LINE',
        backward: source.field('DIRECTION') === 'BACKWARD',
      };
    case 'mp_motor_run_for': {
      const amount = numberOr(source.number('AMOUNT'), 1);
      const unit = source.field('UNIT');
      const shown =
        unit === 'DEGREES' ? `${amount}°` : unit === 'SECONDS' ? `${amount} s` : `${amount}×`;
      return { kind: 'motor', turns: motorTurns(source), amount: shown };
    }
    case 'mp_motor_start':
      return {
        kind: 'motor',
        turns: source.field('DIRECTION') === 'COUNTERCLOCKWISE' ? -1 : 1,
        forever: true,
      };
    case 'mp_wait_seconds':
      return { kind: 'wait', seconds: numberOr(source.number('SECONDS'), 1) };
    case 'mp_wait':
      return { kind: 'wait', seconds: numberOr(source.number('TIME'), 1000) / 1000 };
    case 'controls_repeat_ext':
      return {
        kind: 'repeat',
        times: Math.max(0, Math.round(numberOr(source.number('TIMES'), 4))),
      };
    case 'mp_forever':
    case 'controls_whileUntil':
      return { kind: 'repeat', times: null };
    case 'controls_if':
    case 'mp_switch':
      return { kind: 'choose' };
    case 'mp_sensor_color_is':
      return { kind: 'see', colour: source.field('COLOR') ?? 'RED' };
    case 'mp_sensor_closer':
      return { kind: 'closer', mm: numberOr(source.number('DISTANCE'), 100) };
    case 'mp_light_show':
    case 'mp_light_show_for':
      return { kind: 'picture', matrix: source.field('PICTURE') ?? '' };
    case 'mp_light_button':
      return { kind: 'buttonLight', colour: source.field('COLOR') ?? 'GREEN' };
    case 'mp_sound_beep':
    case 'mp_sound_note':
    case 'mp_hub_beep':
      return { kind: 'sound' };
    default:
      for (const group of SCENE_GROUPS) {
        const scene = group.pick(source);
        if (scene) return scene;
      }
      return null;
  }
}

/** The first blocks' types that have a scene (./draw.ts draws them itself). */
const BASIC_TYPES: readonly string[] = [
  'mp_move',
  'mp_move_start',
  'mp_move_turn',
  'mp_move_until',
  'mp_motor_run_for',
  'mp_motor_start',
  'mp_wait_seconds',
  'mp_wait',
  'controls_repeat_ext',
  'mp_forever',
  'controls_whileUntil',
  'controls_if',
  'mp_switch',
  'mp_sensor_color_is',
  'mp_sensor_closer',
  'mp_light_show',
  'mp_light_show_for',
  'mp_light_button',
  'mp_sound_beep',
  'mp_sound_note',
  'mp_hub_beep',
];

/** Every block type that has a scene, the groups' too (./scenes/). */
export const SCENE_TYPES: readonly string[] = [
  ...BASIC_TYPES,
  ...SCENE_GROUPS.flatMap((group) => group.types),
];
