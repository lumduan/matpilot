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

/** "follow the line between … and … until both see a crossing line" (ADR 0021). */
export const followBetweenUntil = (left = 'C', right = 'D'): BlockState => ({
  type: 'mp_follow_between_until',
  fields: { LEFT_PORT: left, RIGHT_PORT: right },
});

/** "follow the line with … on its … edge for … mm" (ADR 0021). */
export const followLine = (
  mm: number,
  port = 'D',
  edge: 'LEFT' | 'RIGHT' = 'LEFT',
): BlockState => ({
  type: 'mp_follow_line',
  fields: { PORT: port, EDGE: edge },
  inputs: { MM: num(mm) },
});

/** "line up on the line going … with … on the left and … on the right" (ADR 0021). */
export const lineUp = (direction: 'FORWARD' | 'BACKWARD' = 'FORWARD'): BlockState => ({
  type: 'mp_line_up',
  fields: { DIRECTION: direction, LEFT_PORT: 'C', RIGHT_PORT: 'D' },
});

/** A block of your own, "define … ", with blocks inside: its id lets calls find it. */
export const define = (name: string, body: readonly BlockState[] = []): BlockState => {
  const inside = chain(body);
  return {
    type: 'mp_func_define',
    id: `define-${name}`,
    fields: { NAME: name },
    ...(inside ? { inputs: { DO: { block: inside } } } : {}),
  };
};

/** A call of a block of your own, made with `define`. */
export const call = (name: string): BlockState => ({
  type: 'mp_func_call',
  fields: { FUNC: `define-${name}` },
  extraState: { name, inputs: [] },
});
