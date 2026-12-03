/**
 * The simple blocks (ADR 0010) as Learn levels give them (ADR 0022): with the numbers and ports a
 * level starts from, for its toolbox, its starting program and its solution. Every block here is
 * one the Blocks page has; a program made in a level opens there unchanged.
 */
import { SHADOW } from '../blocks/simple-definitions';
import type { FlyoutItem } from '../blocks/toolbox';
import { chain, type BlockState } from './program';

const num = (value: number) => ({ shadow: { type: 'math_number', fields: { NUM: value } } });

/** "move forward for … mm" (or backward). */
export const move = (mm: number, direction: 'FORWARD' | 'BACKWARD' = 'FORWARD'): BlockState => ({
  type: 'mp_move',
  fields: { DIRECTION: direction, UNIT: 'MM' },
  inputs: { AMOUNT: num(mm) },
});

/** "turn …": positive turns right (clockwise), as Pybricks turns. */
export const turn = (degrees: number): BlockState => ({
  type: 'mp_move_turn',
  inputs: { ANGLE: { shadow: { type: SHADOW.turn, fields: { ANGLE: degrees } } } },
});

/** "repeat … times", with blocks inside. */
export const repeat = (times: number, body: readonly BlockState[] = []): BlockState => {
  const inside = chain(body);
  return {
    type: 'controls_repeat_ext',
    inputs: { TIMES: num(times), ...(inside ? { DO: { block: inside } } : {}) },
  };
};

/** "wait … seconds". */
export const wait = (seconds: number): BlockState => ({
  type: 'mp_wait_seconds',
  inputs: { SECONDS: num(seconds) },
});

/** A block for the toolbox. */
export const offer = (block: BlockState): FlyoutItem => ({ kind: 'block', ...block });

/** A line of words in the toolbox, above the blocks it is about. */
export const note = (text: string): FlyoutItem => ({ kind: 'label', text });

/** "move forward until the colour sensor on … sees …" (ADR 0021): a colour, or the line. */
export const moveUntil = (
  target: 'LINE' | 'RED' | 'YELLOW' | 'GREEN' | 'BLUE' | 'WHITE',
  port = 'C',
  direction: 'FORWARD' | 'BACKWARD' = 'FORWARD',
): BlockState => ({
  type: 'mp_move_until',
  fields: { DIRECTION: direction, PORT: port, TARGET: target },
});

/** "colour sensor … sees …?": true or false. */
export const colourIs = (colour: string, port = 'C'): BlockState => ({
  type: 'mp_sensor_color_is',
  fields: { PORT: port, COLOR: colour },
});

/** "if … do … else …", with blocks inside (none to start from in a toolbox). */
export const ifElse = (
  condition?: BlockState,
  then: readonly BlockState[] = [],
  otherwise: readonly BlockState[] = [],
): BlockState => {
  const yes = chain(then);
  const no = chain(otherwise);
  return {
    type: 'controls_if',
    extraState: { hasElse: true },
    inputs: {
      ...(condition ? { IF0: { block: condition } } : {}),
      ...(yes ? { DO0: { block: yes } } : {}),
      ...(no ? { ELSE: { block: no } } : {}),
    },
  };
};

/** "repeat until …", with blocks inside. */
export const repeatUntil = (
  condition?: BlockState,
  body: readonly BlockState[] = [],
): BlockState => {
  const inside = chain(body);
  return {
    type: 'controls_whileUntil',
    fields: { MODE: 'UNTIL' },
    inputs: {
      ...(condition ? { BOOL: { block: condition } } : {}),
      ...(inside ? { DO: { block: inside } } : {}),
    },
  };
};
