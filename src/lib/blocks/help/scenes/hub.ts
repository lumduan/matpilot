/**
 * The help pictures of the program's start and its "when" stacks, the hub's lights, display and
 * volume, waiting, doing things at once, stopping, questions of true and false, colours, print
 * and plot (../draw.ts; the maintainer's ask of 2026-12-14). Each shows what Every block
 * (../../reference.ts) says the block does, with the block's own values.
 *
 * The hub's 5 × 5 lights show what the hub itself shows, by pybricks-micropython v4.1.3
 * (commit c860b6a00301fb7c6ecd429da11dcb5a6c557c7a):
 * - an icon: the pictures in `ICONS`, ported from
 *   https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/parameters/pb_type_icon.c#L19-L238
 * - a number: two slim digits side by side, a faint middle light when it is negative, ">" above
 *   99 and "<" below -99:
 *   https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/common/pb_type_lightmatrix.c#L181-L223
 *   with the digits in `SLIM_DIGITS`, ported from
 *   https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/common/pb_type_lightmatrix_fonts.c#L9-L81
 *   A number with a fraction loses it (a C cast, toward 0):
 *   https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/util_mp/pb_obj_helper.c#L19-L24
 * - text: one character at a time, 500 ms each with the lights off for 50 ms between, and off
 *   at the end:
 *   https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/common/pb_type_lightmatrix.c#L285-L342
 *   The letters are drawn in a simple font of this file's own (`FONT`), not the hub's.
 * - one light: its brightness is held to 0 to 100 %:
 *   https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/common/pb_type_lightmatrix.c#L270-L282
 *   and https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/util_mp/pb_obj_helper.c#L61-L77
 *   as is the speaker's volume:
 *   https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/common/pb_type_speaker.c#L46-L62
 *
 * Every picture's last frame is where it ends, so it still makes sense drawn still (a device that
 * asks for less motion): most start from that frame, set themselves back, and play to it again.
 *
 * Blocks this group pictures: mp_program, mp_when, mp_light_write, mp_light_off, mp_light_pixel,
 * mp_light_button_off, mp_hub_light_on, mp_hub_light_off, mp_hub_display_icon,
 * mp_hub_display_number, mp_hub_display_text, mp_hub_display_off, mp_sound_volume, mp_wait_until,
 * mp_at_once, mp_stop_program, controls_flow_statements, logic_compare, logic_operation,
 * logic_negate, logic_boolean, mp_color, mp_print, mp_plot.
 */
import { SMILE_MATRIX } from '../../fields/matrix-value';
import { LIT, WIDTH, clamp, colourOf, cross, el, hub, label, play, round, tick } from '../kit';
import {
  numberOr,
  type GroupScene,
  type SceneColour,
  type SceneGroup,
  type SceneSource,
} from '../types';

/** How `logic_compare` compares: Blockly's own operator names. */
export type CompareOp = 'EQ' | 'NEQ' | 'LT' | 'LTE' | 'GT' | 'GTE';

type HubKind =
  /** The program's blocks run from the top down. */
  | { readonly kind: 'program' }
  /** A "when" stack starts beside the program the moment its question becomes true. */
  | { readonly kind: 'when' }
  /** Text on the 5 × 5 lights, one character at a time. */
  | { readonly kind: 'text'; readonly text: string }
  /** A number on the 5 × 5 lights. */
  | { readonly kind: 'number'; readonly value: number }
  /** One of Pybricks' pictures (an `Icon` name) on the 5 × 5 lights. */
  | { readonly kind: 'icon'; readonly icon: string }
  /** The 5 × 5 lights go off. */
  | { readonly kind: 'lightsOff' }
  /**
   * One light, column and row from 1 at the top left, brightness in %. 0 and 6 are outside the
   * lights, where nothing lights; null is not a plain number (a variable, a sum), so it changes.
   */
  | {
      readonly kind: 'pixel';
      readonly column: number | null;
      readonly row: number | null;
      readonly brightness: number;
    }
  /** The button's light goes off. */
  | { readonly kind: 'buttonOff' }
  /** The button lights in a colour. */
  | { readonly kind: 'buttonOn'; readonly colour: SceneColour }
  /** The speaker's volume, in %. */
  | { readonly kind: 'volume'; readonly percent: number }
  /** The program waits at a gate until its question is true. */
  | { readonly kind: 'waitUntil' }
  /** Two places run at the same time; `race`: the first done stops the other. */
  | { readonly kind: 'atOnce'; readonly race: boolean }
  /** The program ends, and every motor stops. */
  | { readonly kind: 'stop' }
  /** Out of a loop, or back to its start. */
  | { readonly kind: 'flow'; readonly jump: 'break' | 'continue' }
  /** Two numbers compared: `a` is null when it is not a number typed in the block. */
  | {
      readonly kind: 'compare';
      readonly op: CompareOp;
      readonly a: number | null;
      readonly b: number;
    }
  /** Two questions joined by "and" or "or". */
  | { readonly kind: 'operation'; readonly op: 'AND' | 'OR' }
  /** A question turned round. */
  | { readonly kind: 'negate' }
  /** Always true, or always false. */
  | { readonly kind: 'boolean'; readonly value: boolean }
  /** A colour, or `NONE` (no colour). */
  | { readonly kind: 'colour'; readonly colour: SceneColour }
  /** Lines in the Monitor, as long as the printed text. */
  | { readonly kind: 'print'; readonly length: number }
  /** A line in the Plotter, named; flat at `value` when the block plots a number it holds. */
  | { readonly kind: 'plot'; readonly name: string; readonly value: number | null };

export type HubScene = GroupScene & { readonly group: 'hub' } & HubKind;

// ---------------------------------------------------------------------------------------------
// Reading a block
// ---------------------------------------------------------------------------------------------

const COMPARE_OPS: readonly CompareOp[] = ['EQ', 'NEQ', 'LT', 'LTE', 'GT', 'GTE'];

/** The text in an input: its text block, else its number, else `fallback`. */
function textIn(source: SceneSource, name: string, fallback: string): string {
  const text = source.text?.(name) ?? null;
  if (text !== null && text !== '') return text;
  const number = source.number(name);
  return number === null ? fallback : String(number);
}

/** A column or a row: 1 to 5, or 0 or 6 for any place outside; null when it is not a number. */
const place = (value: number | null) => {
  if (value === null) return null;
  // As the block's round(): a half goes to the even number (../../pybricks.ts).
  const near = Math.round(value);
  return clamp(Math.abs(value % 1) === 0.5 && near % 2 !== 0 ? near - 1 : near, 0, 6);
};

function pickKind(source: SceneSource): HubKind | null {
  switch (source.type) {
    case 'mp_program':
      return { kind: 'program' };
    case 'mp_when':
      return { kind: 'when' };
    case 'mp_light_write':
    case 'mp_hub_display_text':
      return { kind: 'text', text: textIn(source, 'TEXT', 'Hello') };
    case 'mp_hub_display_number':
      return { kind: 'number', value: numberOr(source.number('NUMBER'), 42) };
    case 'mp_hub_display_icon':
      return { kind: 'icon', icon: source.field('ICON') ?? 'HAPPY' };
    case 'mp_light_off':
    case 'mp_hub_display_off':
      return { kind: 'lightsOff' };
    case 'mp_light_pixel':
      return {
        kind: 'pixel',
        column: place(source.number('COLUMN')),
        row: place(source.number('ROW')),
        brightness: clamp(numberOr(source.number('BRIGHTNESS'), 100), 0, 100),
      };
    case 'mp_light_button_off':
    case 'mp_hub_light_off':
      return { kind: 'buttonOff' };
    case 'mp_hub_light_on':
      return { kind: 'buttonOn', colour: source.field('COLOR') ?? 'GREEN' };
    case 'mp_sound_volume':
      return { kind: 'volume', percent: clamp(numberOr(source.number('VOLUME'), 100), 0, 100) };
    case 'mp_wait_until':
      return { kind: 'waitUntil' };
    case 'mp_at_once':
      return { kind: 'atOnce', race: source.field('MODE') === 'RACE' };
    case 'mp_stop_program':
      return { kind: 'stop' };
    case 'controls_flow_statements':
      return { kind: 'flow', jump: source.field('FLOW') === 'CONTINUE' ? 'continue' : 'break' };
    case 'logic_compare': {
      const op = source.field('OP');
      return {
        kind: 'compare',
        op: COMPARE_OPS.find((known) => known === op) ?? 'EQ',
        a: source.number('A'),
        b: numberOr(source.number('B'), 50),
      };
    }
    case 'logic_operation':
      return { kind: 'operation', op: source.field('OP') === 'OR' ? 'OR' : 'AND' };
    case 'logic_negate':
      return { kind: 'negate' };
    case 'logic_boolean':
      return { kind: 'boolean', value: source.field('BOOL') !== 'FALSE' };
    case 'mp_color':
      return { kind: 'colour', colour: source.field('COLOR') ?? 'RED' };
    case 'mp_print':
      return { kind: 'print', length: [...textIn(source, 'VALUE', 'Hello')].length };
    case 'mp_plot':
      return {
        kind: 'plot',
        name: source.field('LABEL') ?? 'value',
        value: source.number('VALUE'),
      };
    default:
      return null;
  }
}

// ---------------------------------------------------------------------------------------------
// The lights' pictures
// ---------------------------------------------------------------------------------------------

/** Pybricks' icons the blocks offer, row by row from the top, 1 lit (cited in the header). */
const ICONS: Readonly<Record<string, string>> = {
  ARROW_UP: '00100 01110 10101 00100 00100',
  ARROW_DOWN: '00100 00100 10101 01110 00100',
  ARROW_LEFT: '00100 01000 11111 01000 00100',
  ARROW_RIGHT: '00100 00010 11111 00010 00100',
  HAPPY: '11011 11011 00000 10001 01110',
  SAD: '11011 11011 00000 01110 10001',
  HEART: '01010 11111 11111 01110 00100',
  FULL: '11111 11111 11111 11111 11111',
  SQUARE: '00000 01110 01110 01110 00000',
  CIRCLE: '01110 11111 11111 11111 01110',
  TRUE: '00001 00010 10100 01000 00000',
  FALSE: '10001 01010 00100 01010 10001',
};

/** The slim digits 0 to 9 of `display.number()`, two lights wide (cited in the header). */
const SLIM_DIGITS: readonly string[] = [
  '11 11 11 11 11',
  '01 01 01 01 01',
  '11 01 11 10 11',
  '11 01 11 01 11',
  '10 11 11 01 01',
  '11 10 11 01 11',
  '11 10 11 11 11',
  '11 01 01 01 01',
  '11 11 00 11 11',
  '11 11 11 01 11',
];

/**
 * A simple 5 × 5 font for the pictures, of this file's own (not the hub's): capital letters,
 * digits and a few signs. A small letter is drawn as its capital.
 */
const FONT: Readonly<Record<string, string>> = {
  A: '.###. #...# ##### #...# #...#',
  B: '####. #...# ####. #...# ####.',
  C: '.#### #.... #.... #.... .####',
  D: '####. #...# #...# #...# ####.',
  E: '##### #.... ####. #.... #####',
  F: '##### #.... ####. #.... #....',
  G: '.#### #.... #..## #...# .###.',
  H: '#...# #...# ##### #...# #...#',
  I: '##### ..#.. ..#.. ..#.. #####',
  J: '##### ...#. ...#. #..#. .##..',
  K: '#...# #..#. ###.. #..#. #...#',
  L: '#.... #.... #.... #.... #####',
  M: '#...# ##.## #.#.# #...# #...#',
  N: '#...# ##..# #.#.# #..## #...#',
  O: '.###. #...# #...# #...# .###.',
  P: '####. #...# ####. #.... #....',
  Q: '.###. #...# #.#.# #..#. .##.#',
  R: '####. #...# ####. #..#. #...#',
  S: '.#### #.... .###. ....# ####.',
  T: '##### ..#.. ..#.. ..#.. ..#..',
  U: '#...# #...# #...# #...# .###.',
  V: '#...# #...# #...# .#.#. ..#..',
  W: '#...# #...# #.#.# ##.## #...#',
  X: '#...# .#.#. ..#.. .#.#. #...#',
  Y: '#...# .#.#. ..#.. ..#.. ..#..',
  Z: '##### ...#. ..#.. .#... #####',
  '0': '.###. #..## #.#.# ##..# .###.',
  '1': '..#.. .##.. ..#.. ..#.. .###.',
  '2': '.###. #...# ..##. .#... #####',
  '3': '####. ....# ..##. ....# ####.',
  '4': '...#. ..##. .#.#. ##### ...#.',
  '5': '##### #.... ####. ....# ####.',
  '6': '.###. #.... ####. #...# .###.',
  '7': '##### ....# ...#. ..#.. .#...',
  '8': '.###. #...# .###. #...# .###.',
  '9': '.###. #...# .#### ....# .###.',
  ' ': '..... ..... ..... ..... .....',
  '!': '..#.. ..#.. ..#.. ..... ..#..',
  '?': '.###. #...# ..##. ..... ..#..',
  '.': '..... ..... ..... ..... ..#..',
  ',': '..... ..... ..... ..#.. .#...',
  '-': '..... ..... .###. ..... .....',
  '+': '..... ..#.. .###. ..#.. .....',
  ':': '..... ..#.. ..... ..#.. .....',
  '<': '...#. ..#.. .#... ..#.. ...#.',
  '>': '.#... ..#.. ...#. ..#.. .#...',
};

/** A character the font lacks: a block. */
const UNKNOWN = '..... .###. .###. .###. .....';

/** A character's 25 lights, row by row: lit or not. */
export function glyph(char: string): boolean[] {
  const rows = FONT[char] ?? FONT[char.toUpperCase()] ?? UNKNOWN;
  return [...rows.replace(/ /g, '')].map((cell) => cell === '#');
}

/** A number's 25 lights, in %, as `display.number()` shows it (cited in the header). */
export function numberLights(value: number): number[] {
  const whole = Math.trunc(value);
  if (whole > 99 || whole < -99) return glyph(whole > 99 ? '>' : '<').map((lit) => (lit ? 100 : 0));
  const size = Math.abs(whole);
  const tens = (SLIM_DIGITS[Math.floor(size / 10)] ?? '').split(' ');
  const units = (SLIM_DIGITS[size % 10] ?? '').split(' ');
  const lights: number[] = [];
  for (let row = 0; row < 5; row += 1) {
    for (let column = 0; column < 5; column += 1) {
      const digit = column < 2 ? tens[row]?.[column] : column > 2 ? units[row]?.[column - 3] : '0';
      lights.push(digit === '1' ? 100 : 0);
    }
  }
  if (whole < 0) lights[12] = 50;
  return lights;
}

/** An icon's 25 lights, in %. */
export function iconLights(name: string): number[] {
  const rows = ICONS[name] ?? ICONS.HAPPY!;
  return [...rows.replace(/ /g, '')].map((cell) => (cell === '1' ? 100 : 0));
}

// ---------------------------------------------------------------------------------------------
// Drawing helpers
// ---------------------------------------------------------------------------------------------

const DARK: Keyframe = { opacity: 0.18, fill: 'var(--muted)' };
/** A light that was on, left faintly, as a robot's start is. */
const FADED: Keyframe = { opacity: 0.34, fill: 'var(--muted)' };
const lit = (percent: number): Keyframe =>
  percent > 0 ? { opacity: 0.35 + (clamp(percent, 0, 100) / 100) * 0.65, fill: LIT } : DARK;

const SHOWN: Keyframe = { opacity: 1 };
const HIDDEN: Keyframe = { opacity: 0 };
/** A block that has not run yet, and one that has. */
const WAITING: Keyframe = { opacity: 0.28 };
const RAN: Keyframe = { opacity: 1 };

/** A state from `at` (0 to 1 of the loop), reached over `fade` before it. */
type Step = readonly [at: number, state: Keyframe, fade?: number];

/**
 * Plays a node through states, each held until the next; the first is the state at the loop's
 * start and the last holds to its end, which is what a still picture shows.
 */
function steps(node: SVGElement, total: number, states: readonly Step[], fade = 0.03): void {
  const frames: Keyframe[] = [];
  let last = 0;
  states.forEach(([at, state, own], index) => {
    if (index === 0) {
      frames.push({ ...state, offset: 0 });
      return;
    }
    const previous = states[index - 1]![1];
    const end = clamp(at, last, 1);
    const start = clamp(end - (own ?? fade), last, end);
    frames.push({ ...previous, offset: start }, { ...state, offset: end });
    last = end;
  });
  frames.push({ ...states[states.length - 1]![1], offset: 1 });
  play(node, frames, total);
}

/** Set back at the loop's start, then on at `at` until the end: what a still picture shows. */
const turnsOn = (node: SVGElement, total: number, at: number, off: Keyframe, on: Keyframe) =>
  steps(node, total, [
    [0, on],
    [0.05, off],
    [at, on],
  ]);

const translate = (x: number, y: number) => `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;

const group = (x: number, y: number, ...children: SVGElement[]) =>
  el('g', { transform: `translate(${x} ${y})` }, ...children);

/** A block of a stack. */
const block = (x: number, y: number, width: number, height = 10) =>
  el('rect', { x, y, width, height, rx: 2.5, class: 'bh-block' });

/** A stack's first block, with its round top. */
const hat = (x: number, y: number, width: number, height = 17) =>
  el('path', {
    d: `M${x} ${y + height} V${y + 7} Q${x} ${y} ${x + 9} ${y} H${x + width - 9} Q${x + width} ${y} ${x + width} ${y + 7} V${y + height} Z`,
    class: 'bh-block',
  });

/** The start mark on the program's first block: a "play" triangle, pulsing as it starts. */
function startMark(cx: number, cy: number, total: number | null, at = 0.08): SVGGElement {
  const triangle = el('path', { d: 'M-3.5 -4.5 L4.5 0 L-3.5 4.5 Z', class: 'bh-nose' });
  if (total === null) return group(cx, cy, triangle);
  steps(
    triangle,
    total,
    [
      [0, { transform: 'scale(1)' }],
      [at, { transform: 'scale(1)' }],
      [at + 0.06, { transform: 'scale(1.6)' }, 0.06],
      [at + 0.12, { transform: 'scale(1)' }, 0.06],
    ],
    0.001,
  );
  return group(cx, cy, triangle);
}

/** A question's diamond (as "if" has), its "?" turning into a tick at `at`. */
function question(svg: SVGSVGElement, cx: number, cy: number, total: number, at: number): void {
  const mark = el(
    'text',
    { x: cx, y: cy + 4.5, class: 'bh-question-mark', 'text-anchor': 'middle' },
    '?',
  );
  const yes = tick(cx + 1, cy);
  svg.append(
    el('path', { d: `M${cx} ${cy - 11} l11 11 l-11 11 l-11 -11 Z`, class: 'bh-question' }),
    mark,
    yes,
  );
  steps(mark, total, [
    [0, HIDDEN],
    [0.05, SHOWN],
    [at, HIDDEN],
  ]);
  turnsOn(yes, total, at, HIDDEN, SHOWN);
}

/** The "off" sign (a circle open at the top, a bar through the gap), lit at `at`. */
function offSign(svg: SVGSVGElement, cx: number, cy: number, total: number, at: number): void {
  const sign = el(
    'g',
    {},
    el('path', {
      d: `M${cx + 4.5} ${cy - 5.4} A7 7 0 1 1 ${cx - 4.5} ${cy - 5.4}`,
      class: 'bh-arrow',
    }),
    el('path', { d: `M${cx} ${cy - 9.5} V${cy - 1.5}`, class: 'bh-arrow' }),
  );
  svg.append(sign);
  for (const part of sign.children) (part as SVGElement).style.setProperty('stroke', 'var(--text)');
  turnsOn(sign, total, at, { opacity: 0.25 }, SHOWN);
}

/** The program's runner jumping along a path of points, seen from `from` to `to`. */
function runner(
  svg: SVGSVGElement,
  points: readonly (readonly [number, number])[],
  total: number,
  trips: readonly (readonly [from: number, to: number])[],
): void {
  const ball = el('circle', { cx: 0, cy: 0, r: 3.6, class: 'bh-mark' });
  svg.append(ball);
  const lengths = points.slice(1).map((point, index) => {
    const before = points[index]!;
    return Math.hypot(point[0] - before[0], point[1] - before[1]);
  });
  const length = lengths.reduce((sum, one) => sum + one, 0) || 1;
  const [x0, y0] = points[0]!;
  const [xn, yn] = points[points.length - 1]!;
  // It starts where the last trip left it, fades, and is put back unseen before each trip.
  const frames: Keyframe[] = [
    { transform: translate(xn, yn), opacity: 1, offset: 0 },
    { transform: translate(xn, yn), opacity: 0, offset: 0.04 },
  ];
  trips.forEach(([from, to], trip) => {
    if (trip > 0) {
      frames.push(
        { transform: translate(xn, yn), opacity: 1, offset: trips[trip - 1]![1] + 0.04 },
        { transform: translate(xn, yn), opacity: 0, offset: trips[trip - 1]![1] + 0.07 },
      );
    }
    frames.push(
      { transform: translate(x0, y0), opacity: 0, offset: from - 0.001 },
      { transform: translate(x0, y0), opacity: 1, offset: from },
    );
    let walked = 0;
    lengths.forEach((one, index) => {
      walked += one;
      const [x, y] = points[index + 1]!;
      frames.push({
        transform: translate(x, y),
        opacity: 1,
        offset: from + (to - from) * (walked / length),
      });
    });
  });
  const end = trips[trips.length - 1]?.[1] ?? 0;
  frames.push({ transform: translate(xn, yn), opacity: 1, offset: Math.min(1, end + 0.04) });
  frames.push({ transform: translate(xn, yn), opacity: 1, offset: 1 });
  play(ball, frames, total);
}

/** An arrow along points, its head at the last one. */
function arrow(points: readonly (readonly [number, number])[]): SVGPathElement {
  const d = points.map(([x, y], index) => `${index === 0 ? 'M' : 'L'}${x} ${y}`).join(' ');
  const [x, y] = points[points.length - 1]!;
  const [px, py] = points[points.length - 2] ?? [x - 1, y];
  const angle = Math.atan2(y - py, x - px);
  const head = (turn: number) =>
    `M${x} ${y} L${(x - 5 * Math.cos(angle + turn)).toFixed(1)} ${(y - 5 * Math.sin(angle + turn)).toFixed(1)}`;
  return el('path', { d: `${d} ${head(0.6)} ${head(-0.6)}`, class: 'bh-arrow' });
}

// ---------------------------------------------------------------------------------------------
// The scenes: stacks of blocks
// ---------------------------------------------------------------------------------------------

function program(svg: SVGSVGElement): void {
  const total = 3800;
  const x = 56;
  const width = 48;
  svg.append(hat(x, 8, width), startMark(x + width / 2, 18, total));
  [28, 41, 54].forEach((y, index) => {
    const step = block(x, y, width, 11);
    svg.append(step, label(String(index + 1), x - 6, y + 9.5));
    turnsOn(step, total, 0.26 + index * 0.17, WAITING, RAN);
  });
  svg.append(
    arrow([
      [x + width + 10, 30],
      [x + width + 10, 64],
    ]),
  );
}

function when(svg: SVGSVGElement): void {
  const total = 4800;
  // The program: its blocks run one after another, round and round (a "repeat forever").
  const main = 12;
  svg.append(hat(main, 8, 46), startMark(main + 23, 18, null));
  const ys = [28, 40, 52, 64];
  ys.forEach((y, index) => {
    const step = block(main, y, 46);
    svg.append(step);
    const states: Step[] = [[0, index === ys.length - 1 ? RAN : WAITING]];
    for (let lap = 0; lap < 2; lap += 1) {
      const at = lap * 0.5 + index * 0.125;
      states.push([at, RAN, 0.01], [at + 0.125, WAITING, 0.02]);
    }
    if (index === ys.length - 1) states.pop();
    steps(step, total, states);
  });
  svg.append(
    arrow([
      [main + 52, 30],
      [main + 52, 72],
    ]),
  );
  // "when": its question turns true, and its blocks start at once, while the program goes on.
  const side = 94;
  const at = 0.4;
  svg.append(hat(side, 8, 56));
  const hexagon = el('path', {
    d: `M${side + 16} 17.5 l5 -6.5 h14 l5 6.5 l-5 6.5 h-14 Z`,
    class: 'bh-question',
  });
  svg.append(hexagon);
  const mark = el(
    'text',
    { x: side + 28, y: 21.5, class: 'bh-question-mark', 'text-anchor': 'middle' },
    '?',
  );
  const yes = tick(side + 29, 18);
  svg.append(mark, yes);
  steps(mark, total, [
    [0, HIDDEN],
    [0.05, SHOWN],
    [at, HIDDEN],
  ]);
  turnsOn(yes, total, at, HIDDEN, SHOWN);
  [28, 40].forEach((y, index) => {
    const step = block(side, y, 56);
    svg.append(step);
    turnsOn(step, total, at + 0.06 + index * 0.125, WAITING, RAN);
  });
}

function waitUntil(svg: SVGSVGElement): void {
  const total = 4400;
  const y = 56;
  const gate = 88;
  const from = 24;
  const stop = gate - 16;
  const to = 128;
  const open = 0.52;
  const stack = () => el('g', {}, block(-9, -11, 18, 6), block(-9, -3, 18, 6), block(-9, 5, 18, 6));
  const ghostStack = stack();
  ghostStack.setAttribute('class', 'bh-ghost');
  ghostStack.style.transform = translate(from, y);
  svg.append(
    el('line', { x1: 12, y1: y + 14, x2: WIDTH - 12, y2: y + 14, class: 'bh-floor' }),
    ghostStack,
  );
  // The gate: a bar hanging from its pin, which swings up when the answer is yes.
  const bar = el('rect', { x: -2, y: 0, width: 4, height: 38, rx: 2, class: 'bh-wall' });
  svg.append(group(gate, 32, bar), el('circle', { cx: gate, cy: 32, r: 2.6, class: 'bh-wheel' }));
  steps(bar, total, [
    [0, { transform: 'rotate(-90deg)' }],
    [0.06, { transform: 'rotate(0deg)' }],
    [open + 0.1, { transform: 'rotate(-90deg)' }, 0.08],
  ]);
  question(svg, gate, 14, total, open);
  const moving = stack();
  svg.append(moving);
  play(
    moving,
    [
      { transform: translate(to, y), opacity: 1, offset: 0 },
      { transform: translate(to, y), opacity: 0, offset: 0.04 },
      { transform: translate(from, y), opacity: 0, offset: 0.05 },
      { transform: translate(from, y), opacity: 1, offset: 0.09 },
      { transform: translate(from, y), opacity: 1, offset: 0.12, easing: 'ease-in-out' },
      { transform: translate(stop, y), opacity: 1, offset: 0.32 },
      { transform: translate(stop, y), opacity: 1, offset: open + 0.1, easing: 'ease-in-out' },
      { transform: translate(to, y), opacity: 1, offset: 0.84 },
      { transform: translate(to, y), opacity: 1, offset: 1 },
    ],
    total,
  );
}

function atOnce(svg: SVGSVGElement, race: boolean): void {
  const total = 4600;
  // The block itself: its top, its side and its bottom, round both places.
  const frame = el(
    'g',
    { opacity: 0.55 },
    el('rect', { x: 34, y: 6, width: 90, height: 10, rx: 2.5, class: 'bh-block' }),
    el('rect', { x: 34, y: 6, width: 7, height: 70, rx: 2.5, class: 'bh-block' }),
    el('rect', { x: 34, y: 68, width: 90, height: 8, rx: 2.5, class: 'bh-block' }),
  );
  svg.append(frame);
  const step = 0.13;
  const first = 0.12;
  const lane = (x: number, count: number, stopped: number | null) =>
    Array.from({ length: count }, (_, index) => {
      const one = block(x, 20 + index * 10, 32, 8);
      svg.append(one);
      if (stopped !== null && index >= stopped) one.style.setProperty('opacity', '0.28');
      else turnsOn(one, total, first + index * step, WAITING, RAN);
      return one;
    });
  // The quicker place has two blocks, the slower four.
  lane(48, 2, null);
  lane(86, 4, race ? 2 : null);
  const quickDone = first + 2 * step - 0.02;
  const slowDone = first + 4 * step - 0.02;
  const quickTick = tick(64, 45);
  svg.append(quickTick);
  turnsOn(quickTick, total, quickDone, HIDDEN, SHOWN);
  let next: number;
  if (race) {
    const stopped = cross(102, 44);
    svg.append(stopped);
    turnsOn(stopped, total, quickDone + 0.02, HIDDEN, SHOWN);
    next = quickDone + 0.08;
  } else {
    const slowTick = tick(102, 63);
    svg.append(slowTick);
    turnsOn(slowTick, total, slowDone, HIDDEN, SHOWN);
    next = slowDone + 0.06;
  }
  // The block after it runs when "at the same time" is done.
  const after = block(34, 80, 46, 9);
  svg.append(after);
  turnsOn(after, total, next, WAITING, RAN);
}

/** A stop sign's shape: an octagon (no word on it). */
function octagon(cx: number, cy: number, radius: number): string {
  const points = Array.from({ length: 8 }, (_, index) => {
    const angle = ((index * 45 + 22.5) * Math.PI) / 180;
    return `${(cx + radius * Math.cos(angle)).toFixed(1)} ${(cy + radius * Math.sin(angle)).toFixed(1)}`;
  });
  return `M${points.join(' L')} Z`;
}

function stopProgram(svg: SVGSVGElement): void {
  const total = 3800;
  const x = 18;
  const width = 50;
  const at = 0.5;
  svg.append(hat(x, 6, width), startMark(x + width / 2, 16, total));
  [26, 39].forEach((y, index) => {
    const step = block(x, y, width, 11);
    svg.append(step);
    turnsOn(step, total, 0.18 + index * 0.16, WAITING, RAN);
  });
  const sign = el(
    'g',
    {},
    el('path', { d: octagon(0, 0, 12) }),
    el('path', { d: octagon(0, 0, 9.5) }),
  );
  const [outer, inner] = [...sign.children] as SVGElement[];
  outer?.style.setProperty('fill', 'var(--error-text)');
  inner?.style.setProperty('fill', 'none');
  inner?.style.setProperty('stroke', 'var(--bg)');
  inner?.style.setProperty('stroke-width', '1.4');
  svg.append(group(x + width / 2, 67, sign));
  steps(sign, total, [
    [0, { opacity: 1, transform: 'scale(1)' }],
    [0.05, { opacity: 0.3, transform: 'scale(1)' }],
    [at, { opacity: 1, transform: 'scale(1.25)' }, 0.04],
    [at + 0.08, { opacity: 1, transform: 'scale(1)' }, 0.06],
  ]);
  // A motor turns while the program runs, and stops dead with it.
  const cx = 116;
  const cy = 46;
  svg.append(
    el('circle', { cx, cy, r: 27, class: 'bh-motor' }),
    el('circle', { cx, cy, r: 20, class: 'bh-motor-face' }),
  );
  const axle = el(
    'g',
    {},
    el('path', { d: 'M-3 -10 H3 V-3 H10 V3 H3 V10 H-3 V3 H-10 V-3 H-3 Z', class: 'bh-axle' }),
    el('circle', { cx: 0, cy: -15, r: 2.8, class: 'bh-mark' }),
  );
  svg.append(group(cx, cy, axle));
  play(
    axle,
    [
      { transform: 'rotate(0deg)', offset: 0 },
      { transform: 'rotate(720deg)', offset: at },
      { transform: 'rotate(720deg)', offset: 1 },
    ],
    total,
  );
}

function flow(svg: SVGSVGElement, jump: 'break' | 'continue'): void {
  const total = jump === 'break' ? 3800 : 4400;
  // The loop: its top, its side and its bottom, and the blocks inside.
  const x = 26;
  svg.append(
    el(
      'g',
      { opacity: 0.55 },
      el('rect', { x, y: 6, width: 80, height: 10, rx: 2.5, class: 'bh-block' }),
      el('rect', { x, y: 6, width: 7, height: 62, rx: 2.5, class: 'bh-block' }),
      el('rect', { x, y: 60, width: 80, height: 8, rx: 2.5, class: 'bh-block' }),
    ),
    el('text', { x: x + 40, y: 14.5, class: 'bh-label', 'text-anchor': 'middle' }, '↻'),
  );
  const first = block(x + 12, 20, 60, 9);
  const jumper = block(x + 12, 33, 60, 9);
  jumper.style.setProperty('stroke', 'var(--text)');
  jumper.style.setProperty('stroke-width', '1.5');
  const skipped = block(x + 12, 46, 60, 9);
  skipped.style.setProperty('opacity', '0.28');
  const after = block(x, 76, 48, 10);
  svg.append(first, jumper, skipped, after);
  const out: [number, number] = [x + 74, 37.5];
  const side = 122;
  if (jump === 'break') {
    // Out of the loop: the program goes on after it.
    const path: [number, number][] = [out, [side, 37.5], [side, 81], [x + 52, 81]];
    svg.append(arrow(path));
    turnsOn(first, total, 0.14, WAITING, RAN);
    turnsOn(jumper, total, 0.28, WAITING, RAN);
    runner(svg, path, total, [[0.31, 0.5]]);
    turnsOn(after, total, 0.52, WAITING, RAN);
    return;
  }
  // Back to the loop's start: the blocks after it are skipped, and the loop goes round again.
  after.style.setProperty('opacity', '0.28');
  const path: [number, number][] = [out, [side, 37.5], [side, 11], [x + 82, 11]];
  svg.append(arrow(path));
  const laps = [0.1, 0.52];
  const firstSteps: Step[] = [
    [0, RAN],
    [0.05, WAITING],
  ];
  const jumperSteps: Step[] = [
    [0, RAN],
    [0.05, WAITING],
  ];
  laps.forEach((at, lap) => {
    if (lap > 0) {
      firstSteps.push([at - 0.04, WAITING]);
      jumperSteps.push([at - 0.04, WAITING]);
    }
    firstSteps.push([at, RAN]);
    jumperSteps.push([at + 0.12, RAN]);
  });
  steps(first, total, firstSteps);
  steps(jumper, total, jumperSteps);
  runner(
    svg,
    path,
    total,
    laps.map((at) => [at + 0.15, at + 0.32] as const),
  );
}

// ---------------------------------------------------------------------------------------------
// The scenes: the hub
// ---------------------------------------------------------------------------------------------

/** Roughly how wide a character is, in ems, in the labels' bold font. */
const widthOf = (char: string) =>
  /[MW]/.test(char) ? 0.95 : /[A-Z]/.test(char) ? 0.72 : /[il!.,:'|]/.test(char) ? 0.32 : 0.62;

function text(svg: SVGSVGElement, value: string): void {
  const face = hub(svg);
  const characters = [...value];
  const shown = characters.slice(0, 6);
  const slot = 620;
  const on = 560;
  const total = shown.length * slot + 900;
  const glyphs = shown.map(glyph);
  for (let index = 0; index < 25; index += 1) {
    if (!glyphs.some((one) => one[index])) continue;
    const state = (letter: number) => (glyphs[letter]?.[index] ? lit(100) : DARK);
    const states: Step[] = [[0, state(0)]];
    shown.forEach((_, letter) => {
      states.push([(letter * slot) / total, state(letter), 0.005]);
      states.push([(letter * slot + on) / total, DARK, 0.01]);
    });
    states.push([1, state(0), 0.005]);
    steps(face.cell(Math.floor(index / 5), index % 5), total, states);
  }
  // The text, each character marked while the lights show it.
  const words = el('text', { x: 134, y: 52, class: 'bh-label', 'text-anchor': 'middle' });
  const size = shown.length > 4 ? 9.5 : 11;
  words.style.setProperty('font-size', `${size}px`);
  // Squeezed into the room beside the hub when it would not fit.
  const wide = shown.reduce((sum, char) => sum + size * widthOf(char), 0);
  if (wide > 44) {
    words.setAttribute('textLength', '44');
    words.setAttribute('lengthAdjust', 'spacingAndGlyphs');
  }
  svg.append(words);
  const MUTED: Keyframe = { fill: 'var(--muted)' };
  const MARKED: Keyframe = { fill: 'var(--accent)' };
  shown.forEach((char, letter) => {
    const span = el('tspan', {}, char);
    words.append(span);
    const first = letter === 0 ? MARKED : MUTED;
    steps(span, total, [
      [0, first],
      [(letter * slot) / total, MARKED, 0.005],
      [(letter * slot + on) / total, MUTED, 0.01],
      [1, first, 0.005],
    ]);
  });
  if (characters.length > shown.length) words.append(el('tspan', {}, '…'));
}

/** Lights the hub's 5 × 5 lights to `lights` (in %), coming on at `at(index)`. */
function showLights(
  svg: SVGSVGElement,
  lights: readonly number[],
  total: number,
  at: (index: number) => number,
): void {
  const face = hub(svg);
  lights.forEach((level, index) => {
    if (level <= 0) return;
    turnsOn(face.cell(Math.floor(index / 5), index % 5), total, at(index), DARK, lit(level));
  });
}

function number(svg: SVGSVGElement, value: number): void {
  // The minus light first, then the tens, then the ones.
  showLights(svg, numberLights(value), 3200, (index) =>
    index % 5 === 2 ? 0.14 : index % 5 < 2 ? 0.22 : 0.38,
  );
  svg.append(label(String(round(value))));
}

function icon(svg: SVGSVGElement, name: string): void {
  showLights(svg, iconLights(name), 3400, (index) => 0.12 + (index / 25) * 0.35);
}

function lightsOff(svg: SVGSVGElement): void {
  const face = hub(svg);
  const total = 3600;
  const off = 0.45;
  [...SMILE_MATRIX].forEach((char, index) => {
    const level = Number.parseInt(char, 11) * 10;
    if (!(level > 0)) return;
    steps(face.cell(Math.floor(index / 5), index % 5), total, [
      [0, FADED],
      [0.08, lit(level)],
      [off + 0.15, FADED, 0.15],
    ]);
  });
  offSign(svg, 132, 34, total, off);
}

function buttonOff(svg: SVGSVGElement): void {
  const face = hub(svg);
  const total = 3400;
  const off = 0.45;
  const colour: Keyframe = { fill: colourOf('GREEN') };
  const dark: Keyframe = { fill: 'var(--muted)' };
  steps(face.button, total, [
    [0, dark],
    [0.08, colour],
    [off + 0.15, dark, 0.15],
  ]);
  offSign(svg, 132, 72, total, off);
}

function buttonOn(svg: SVGSVGElement, colour: SceneColour): void {
  const face = hub(svg);
  const total = 3200;
  const glow = el('circle', { cx: 80, cy: 72, r: 11.5, fill: colourOf(colour) });
  face.button.before(glow);
  // A clear edge, so a white light shows on a light page too.
  face.button.style.setProperty('stroke', 'var(--muted)');
  steps(face.button, total, [
    [0, { fill: colourOf(colour) }],
    [0.06, { fill: 'var(--muted)' }],
    [0.24, { fill: colourOf(colour) }, 0.08],
  ]);
  steps(
    glow,
    total,
    [
      [0, { opacity: 0.4 }],
      [0.06, { opacity: 0 }, 0.03],
      [0.26, { opacity: 0.4 }, 0.1],
      [0.45, { opacity: 0.15 }],
      [0.65, { opacity: 0.4 }],
      [0.85, { opacity: 0.15 }],
      [1, { opacity: 0.4 }],
    ],
    0.18,
  );
}

/** Between two of the hub's lights, middle to middle. */
const PITCH = 8.4;

function pixel(
  svg: SVGSVGElement,
  column: number | null,
  row: number | null,
  brightness: number,
): void {
  const face = hub(svg);
  // Marks at the column's top and the row's start, then the light where they meet.
  const columnMark = el('path', { d: 'M60 8.4 h6 l-3 4 Z', class: 'bh-mark' });
  const rowMark = el('path', { d: 'M54 14 v6 l4 -3 Z', class: 'bh-mark' });
  svg.append(columnMark, rowMark, label(`${round(brightness)} %`));
  const across = (at: number) => translate((at - 1) * PITCH, 0);
  const down = (at: number) => translate(0, (at - 1) * PITCH);
  if (column !== null && row !== null) {
    const total = 3000;
    columnMark.style.transform = across(column);
    rowMark.style.transform = down(row);
    for (const mark of [columnMark, rowMark]) turnsOn(mark, total, 0.16, { opacity: 0.15 }, SHOWN);
    // Outside the lights the marks point past them, and nothing lights.
    if (column >= 1 && column <= 5 && row >= 1 && row <= 5) {
      turnsOn(face.cell(row - 1, column - 1), total, 0.36, DARK, lit(brightness));
    }
    return;
  }
  // A variable or a sum: its mark goes along the lights, 1 to 5, and lights one after another. They
  // stay on, as on the hub, so a still picture shows the whole line.
  const total = 5000;
  const places = [1, 2, 3, 4, 5];
  const at = (index: number) => 0.06 + index * 0.16;
  const goes = (mark: SVGElement, to: (place: number) => string) =>
    steps(
      mark,
      total,
      places.map((each, index): Step => [index === 0 ? 0 : at(index), { transform: to(each) }]),
    );
  if (column === null) goes(columnMark, across);
  else columnMark.style.transform = across(column);
  if (row === null) goes(rowMark, down);
  else rowMark.style.transform = down(row);
  places.forEach((each, index) => {
    const [c, r] = [column ?? each, row ?? each];
    if (c < 1 || c > 5 || r < 1 || r > 5) return;
    turnsOn(face.cell(r - 1, c - 1), total, at(index), DARK, lit(brightness));
  });
}

function volume(svg: SVGSVGElement, percent: number): void {
  const total = 3000;
  const x = 34;
  const y = 48;
  svg.append(
    el('path', { d: `M${x - 18} ${y - 8} h10 l12 -11 v38 l-12 -11 h-10 Z`, class: 'bh-speaker' }),
  );
  if (percent <= 0) svg.append(cross(x + 11, y));
  // Ten bars, one for each 10 %, lit from the quietest up to the block's volume.
  const count = Math.round(percent / 10);
  for (let index = 0; index < 10; index += 1) {
    const height = 6 + index * 4.2;
    const bar = el('rect', {
      x: 54 + index * 9,
      y: 70 - height,
      width: 6,
      height,
      rx: 1.5,
      class: 'bh-pixel',
    });
    svg.append(bar);
    if (index < count) {
      turnsOn(bar, total, 0.12 + index * 0.05, DARK, { opacity: 1, fill: 'var(--accent)' });
    }
  }
  svg.append(label(`${round(percent)} %`));
}

// ---------------------------------------------------------------------------------------------
// The scenes: true and false, colours
// ---------------------------------------------------------------------------------------------

type Relation = -1 | 0 | 1;

const HOLDS: Readonly<Record<CompareOp, (relation: Relation) => boolean>> = {
  EQ: (relation) => relation === 0,
  NEQ: (relation) => relation !== 0,
  LT: (relation) => relation < 0,
  LTE: (relation) => relation <= 0,
  GT: (relation) => relation > 0,
  GTE: (relation) => relation >= 0,
};

/** The examples that show what an operator means: the first number smaller, equal or bigger. */
const EXAMPLES: Readonly<Record<CompareOp, readonly Relation[]>> = {
  EQ: [0, 1],
  NEQ: [1, 0],
  LT: [-1, 1],
  LTE: [-1, 0, 1],
  GT: [1, -1],
  GTE: [1, 0, -1],
};

/**
 * The rows the comparison picture shows: examples round the block's second number, one true
 * and one false (and an equal one for ≤ and ≥); the block's own numbers take the place of the
 * example they are like.
 */
export function compareRows(
  op: CompareOp,
  a: number | null,
  b: number,
): { a: number; b: number; holds: boolean }[] {
  const relationOf = (value: number) => Math.sign(value - b) as Relation;
  // Steps the size of the number: 40 and 60 round 50, 2.5 and 4.5 round 3.5.
  const step = Math.abs(b) >= 10 ? 10 : 1;
  const rows = EXAMPLES[op].map((relation) => ({
    a: b + relation * step,
    b,
    holds: HOLDS[op](relation),
  }));
  if (a !== null) {
    const own = { a, b, holds: HOLDS[op](relationOf(a)) };
    let index = rows.findIndex((row) => relationOf(row.a) === relationOf(a));
    if (index < 0) index = rows.findIndex((row) => row.holds === own.holds);
    rows[Math.max(0, index)] = own;
  }
  return rows;
}

/** An operator drawn (=, ≠, <, ≤, >, ≥), centred on (cx, cy). */
function operator(op: CompareOp, cx: number, cy: number): SVGPathElement {
  const less = `M${cx + 5} ${cy - 5.5} L${cx - 5} ${cy - 1} L${cx + 5} ${cy + 3.5}`;
  const more = `M${cx - 5} ${cy - 5.5} L${cx + 5} ${cy - 1} L${cx - 5} ${cy + 3.5}`;
  const under = `M${cx - 5} ${cy + 6.5} H${cx + 5}`;
  const equal = `M${cx - 5.5} ${cy - 3} H${cx + 5.5} M${cx - 5.5} ${cy + 3} H${cx + 5.5}`;
  const d: Record<CompareOp, string> = {
    EQ: equal,
    NEQ: `${equal} M${cx + 3.5} ${cy - 7} L${cx - 3.5} ${cy + 7}`,
    LT: `M${cx + 5} ${cy - 6} L${cx - 5} ${cy} L${cx + 5} ${cy + 6}`,
    LTE: `${less} ${under}`,
    GT: `M${cx - 5} ${cy - 6} L${cx + 5} ${cy} L${cx - 5} ${cy + 6}`,
    GTE: `${more} ${under}`,
  };
  const path = el('path', { d: d[op], class: 'bh-note-stem' });
  path.style.setProperty('stroke-width', '2.2');
  return path;
}

function compare(svg: SVGSVGElement, op: CompareOp, a: number | null, b: number): void {
  const rows = compareRows(op, a, b);
  const gap = rows.length === 3 ? 27 : 32;
  const top = rows.length === 3 ? 22 : 34;
  const each = 0.26;
  const total = 1300 * rows.length + 1400;
  rows.forEach((row, index) => {
    const y = top + index * gap;
    const big = (x: number, anchor: string, value: number) => {
      const node = el(
        'text',
        { x, y, class: 'bh-question-mark', 'text-anchor': anchor },
        String(round(value)),
      );
      node.style.setProperty('font-size', '15px');
      return node;
    };
    const line = el(
      'g',
      {},
      big(62, 'end', row.a),
      operator(op, 75, y - 5),
      big(88, 'start', row.b),
    );
    // The answer after the second number, however long it is.
    const x = clamp(88 + String(round(row.b)).length * 9.5 + 14, 132, 150);
    const answer = row.holds ? tick(x, y - 5) : cross(x, y - 5);
    svg.append(line, answer);
    const at = 0.1 + index * each;
    turnsOn(line, total, at, HIDDEN, SHOWN);
    turnsOn(answer, total, at + 0.1, HIDDEN, SHOWN);
  });
}

/** The cases of "and" and "or", ordered so the last (a still picture's) says the most. */
const CASES: Readonly<Record<'AND' | 'OR', readonly (readonly [boolean, boolean])[]>> = {
  AND: [
    [true, true],
    [false, true],
    [false, false],
    [true, false],
  ],
  OR: [
    [false, false],
    [true, true],
    [true, false],
    [false, true],
  ],
};

/**
 * "and" and "or" as switches on the way to a lamp: one after the other for "and" (both must be
 * closed), side by side for "or" (either will do). A closed switch is a true question.
 */
function operation(svg: SVGSVGElement, op: 'AND' | 'OR'): void {
  const cases = CASES[op];
  const total = 1400 * cases.length;
  const lamp = { x: 136, y: 50 };
  const wire = (x1: number, y1: number, x2: number, y2: number, on: boolean) =>
    el('line', { x1, y1, x2, y2, class: on ? 'bh-wave' : 'bh-track' });
  const lever = (x: number, y: number, closed: boolean) =>
    el('line', {
      x1: x,
      y1: y,
      x2: closed ? x + 20 : x + 16.4,
      y2: closed ? y : y - 11.5,
      class: 'bh-hand',
    });
  const dots = (x: number, y: number) => [
    el('circle', { cx: x, cy: y, r: 2.2, class: 'bh-wheel' }),
    el('circle', { cx: x + 20, cy: y, r: 2.2, class: 'bh-wheel' }),
  ];
  const answer = (value: boolean, x: number, y: number) => (value ? tick(x, y) : cross(x, y));
  svg.append(
    el('circle', { cx: 10, cy: 50, r: 3.2, class: 'bh-wheel' }),
    el('circle', { cx: lamp.x, cy: lamp.y, r: 9, class: 'bh-question' }),
  );
  const switches: (readonly [number, number])[] =
    op === 'AND'
      ? [
          [34, 50],
          [82, 50],
        ]
      : [
          [42, 28],
          [42, 72],
        ];
  for (const [x, y] of switches) svg.append(...dots(x, y));
  cases.forEach(([first, second], index) => {
    const result = op === 'AND' ? first && second : first || second;
    const parts: SVGElement[] = [];
    if (op === 'AND') {
      parts.push(
        wire(10, 50, 34, 50, true),
        wire(54, 50, 82, 50, first),
        wire(102, 50, lamp.x - 9, 50, first && second),
        lever(34, 50, first),
        lever(82, 50, second),
        answer(first, 44, 30),
        answer(second, 92, 30),
      );
    } else {
      parts.push(
        wire(10, 50, 26, 50, true),
        wire(26, 28, 26, 72, true),
        wire(26, 28, 42, 28, true),
        wire(26, 72, 42, 72, true),
        wire(62, 28, 112, 28, first),
        wire(112, 28, 112, 50, first),
        wire(62, 72, 112, 72, second),
        wire(112, 72, 112, 50, second),
        wire(112, 50, lamp.x - 9, 50, result),
        lever(42, 28, first),
        lever(42, 72, second),
        answer(first, 84, 19),
        answer(second, 84, 84),
      );
    }
    if (result) {
      const glow = el('circle', { cx: lamp.x, cy: lamp.y, r: 9, fill: colourOf('YELLOW') });
      glow.style.setProperty('stroke', 'var(--text)');
      parts.push(glow);
      for (let ray = 0; ray < 6; ray += 1) {
        const angle = (ray * 60 * Math.PI) / 180;
        const line = el('line', {
          x1: lamp.x + 12 * Math.cos(angle),
          y1: lamp.y + 12 * Math.sin(angle),
          x2: lamp.x + 15.5 * Math.cos(angle),
          y2: lamp.y + 15.5 * Math.sin(angle),
          class: 'bh-arrow',
        });
        line.style.setProperty('stroke', 'var(--warn-text)');
        parts.push(line);
      }
    }
    parts.push(answer(result, lamp.x, 80));
    const scene = el('g', {}, ...parts);
    svg.append(scene);
    const from = index / cases.length;
    const to = (index + 1) / cases.length;
    const last = index === cases.length - 1;
    // Each case fades in as the one before it fades out.
    const states: Step[] = [[0, last ? SHOWN : HIDDEN]];
    if (index > 0) states.push([0.02, HIDDEN, 0.02], [from, SHOWN, 0.02]);
    else states.push([0.02, SHOWN, 0.02]);
    if (!last) states.push([to, HIDDEN, 0.02]);
    steps(scene, total, states);
  });
}

/** A question's hexagon, centred on (cx, cy). */
const hexagon = (cx: number, cy: number, width: number, height: number) =>
  el('path', {
    d: `M${cx - width / 2} ${cy} l${height / 2} ${-height / 2} h${width - height} l${height / 2} ${height / 2} l${-height / 2} ${height / 2} h${height - width} Z`,
    class: 'bh-question',
  });

function negate(svg: SVGSVGElement): void {
  const total = 4200;
  const card = (value: boolean) =>
    el('g', {}, hexagon(0, 0, 30, 20), value ? tick(1, 0) : cross(0, 0));
  [true, false].forEach((value, index) => {
    const y = index === 0 ? 28 : 68;
    const at = 0.18 + index * 0.36;
    svg.append(
      group(38, y, card(value)),
      arrow([
        [60, y],
        [96, y],
      ]),
    );
    // The answer turns over, from the question's own to its opposite.
    const before = card(value);
    const after = card(!value);
    svg.append(group(122, y, before, after));
    steps(before, total, [
      [0, { transform: 'scaleX(0)' }],
      [0.05, { transform: 'scaleX(1)' }],
      [at + 0.06, { transform: 'scaleX(0)' }, 0.06],
    ]);
    steps(after, total, [
      [0, { transform: 'scaleX(1)' }],
      [0.05, { transform: 'scaleX(0)' }],
      [at + 0.06, { transform: 'scaleX(0)' }],
      [at + 0.12, { transform: 'scaleX(1)' }, 0.06],
    ]);
  });
}

/** Something that pops up at `at` and stays, centred on its group's (0, 0). */
function popsUp(node: SVGElement, total: number, at: number): void {
  steps(node, total, [
    [0, { transform: 'scale(1)' }],
    [0.05, { transform: 'scale(0)' }],
    [at, { transform: 'scale(1.15)' }, 0.1],
    [at + 0.08, { transform: 'scale(1)' }, 0.08],
  ]);
}

function boolean(svg: SVGSVGElement, value: boolean): void {
  const total = 3000;
  svg.append(hexagon(80, 46, 76, 46));
  const mark = value
    ? el('path', { d: 'M-15 0 l10 11 l20 -23', class: 'bh-yes-mark' })
    : el('path', { d: 'M-11 -11 l22 22 M11 -11 l-22 22', class: 'bh-no-mark' });
  mark.style.setProperty('stroke-width', '4.5');
  svg.append(group(80, 46, mark));
  popsUp(mark, total, 0.25);
}

function colour(svg: SVGSVGElement, name: SceneColour): void {
  const total = 3000;
  const swatch =
    name === 'NONE'
      ? el(
          'g',
          {},
          el('rect', { x: -22, y: -22, width: 44, height: 44, rx: 8, class: 'bh-track' }),
          el('path', { d: 'M-14 14 L14 -14', class: 'bh-arrow' }),
        )
      : el('rect', {
          x: -22,
          y: -22,
          width: 44,
          height: 44,
          rx: 8,
          fill: colourOf(name),
          class: 'bh-patch',
        });
  // A clear edge, so a white swatch shows on a light page too.
  if (name !== 'NONE') {
    swatch.style.setProperty('stroke', 'var(--muted)');
    swatch.style.setProperty('stroke-width', '1.5');
  }
  svg.append(group(80, 46, swatch));
  popsUp(swatch, total, 0.25);
}

// ---------------------------------------------------------------------------------------------
// The scenes: the Monitor and the Plotter, on the computer
// ---------------------------------------------------------------------------------------------

/** The hub, small, sending values along a wire to the computer's window: at each of `times`. */
function sending(svg: SVGSVGElement, total: number, times: readonly number[]): void {
  svg.append(el('rect', { x: 8, y: 30, width: 26, height: 36, rx: 5, class: 'bh-hub' }));
  for (let row = 0; row < 3; row += 1) {
    for (let column = 0; column < 3; column += 1) {
      svg.append(
        el('rect', {
          x: 14 + column * 5.5,
          y: 35 + row * 5.5,
          width: 3.5,
          height: 3.5,
          rx: 0.8,
          class: 'bh-pixel',
        }),
      );
    }
  }
  svg.append(
    el('circle', { cx: 21, cy: 58, r: 3, class: 'bh-button' }),
    el('line', { x1: 36, y1: 48, x2: 50, y2: 48, class: 'bh-track' }),
  );
  const dot = el('circle', { cx: 0, cy: 0, r: 2.6, class: 'bh-mark' });
  svg.append(dot);
  const frames: Keyframe[] = [{ transform: translate(36, 48), opacity: 0, offset: 0 }];
  for (const at of times) {
    frames.push(
      { transform: translate(36, 48), opacity: 0, offset: at - 0.07 },
      { transform: translate(36, 48), opacity: 1, offset: at - 0.065 },
      { transform: translate(52, 48), opacity: 1, offset: at },
      { transform: translate(52, 48), opacity: 0, offset: at + 0.005 },
    );
  }
  frames.push({ transform: translate(36, 48), opacity: 0, offset: 1 });
  play(dot, frames, total);
}

/** The computer's window, with its stand; its inside is x 52 to 150, y 18 to 76. */
function screen(svg: SVGSVGElement): void {
  svg.append(
    el('rect', { x: 94, y: 77, width: 14, height: 6, class: 'bh-wall' }),
    el('rect', { x: 84, y: 83, width: 34, height: 3.5, rx: 1.75, class: 'bh-wall' }),
    el('rect', { x: 52, y: 8, width: 98, height: 69, rx: 4, class: 'bh-hub' }),
    el('line', { x1: 53, y1: 18, x2: 149, y2: 18, class: 'bh-floor' }),
  );
  for (const x of [58, 63.5, 69]) {
    svg.append(el('circle', { cx: x, cy: 13, r: 1.7, class: 'bh-wall' }));
  }
}

function print(svg: SVGSVGElement, length: number): void {
  const total = 4400;
  screen(svg);
  const times = [0.14, 0.32, 0.5, 0.68];
  sending(svg, total, times);
  const width = clamp(length * 5, 12, 80);
  times.forEach((at, index) => {
    const line = el('rect', { x: 59, y: 25 + index * 11, width, height: 5, rx: 2.5 });
    line.style.setProperty('fill', 'var(--text)');
    svg.append(line);
    turnsOn(line, total, at, HIDDEN, { opacity: 0.75 });
  });
}

/** A sensor's values over time, 0 (low) to 1 (high), for the plotted line. */
const READINGS = [0.3, 0.34, 0.45, 0.62, 0.74, 0.7, 0.55, 0.4, 0.33, 0.38, 0.52, 0.68, 0.8, 0.78];

function plot(svg: SVGSVGElement, name: string, value: number | null): void {
  const total = 4400;
  screen(svg);
  const left = 64;
  const right = 142;
  const bottom = 70;
  const axes = el('path', { d: `M${left} 24 V${bottom} H${right + 2}`, class: 'bh-note-stem' });
  axes.style.setProperty('stroke', 'var(--muted)');
  axes.style.setProperty('stroke-width', '1.2');
  svg.append(axes);
  const shownName = [...name].length > 14 ? `${[...name].slice(0, 13).join('')}…` : name;
  const title = el('text', { x: left + 4, y: 28, class: 'bh-label' }, shownName);
  title.style.setProperty('fill', 'var(--accent)');
  title.style.setProperty('font-size', '8.5px');
  svg.append(title);
  // A number the block holds is the same every time: a flat line.
  const level = (index: number) => (value === null ? (READINGS[index] ?? 0.5) : 0.45);
  const points = Array.from({ length: READINGS.length }, (_, index) => [
    left + 3 + ((right - left - 3) * index) / (READINGS.length - 1),
    bottom - 8 - level(index) * 32,
  ]);
  const start = 0.1;
  const end = 0.75;
  const times: number[] = [];
  points.slice(1).forEach((point, index) => {
    const before = points[index]!;
    const segment = el('line', {
      x1: before[0]!,
      y1: before[1]!,
      x2: point[0]!,
      y2: point[1]!,
      class: 'bh-wave',
    });
    segment.style.setProperty('stroke-width', '2');
    svg.append(segment);
    const at = start + ((end - start) * (index + 1)) / (points.length - 1);
    if (index % 3 === 0) times.push(at);
    turnsOn(segment, total, at, HIDDEN, SHOWN);
  });
  if (value !== null) {
    const [x, y] = points[points.length - 1]!;
    svg.append(label(String(round(value)), x!, y! - 5));
  }
  sending(svg, total, times);
}

// ---------------------------------------------------------------------------------------------
// The group
// ---------------------------------------------------------------------------------------------

export const HUB: SceneGroup<HubScene> = {
  name: 'hub',
  types: [
    'mp_program',
    'mp_when',
    'mp_light_write',
    'mp_light_off',
    'mp_light_pixel',
    'mp_light_button_off',
    'mp_hub_light_on',
    'mp_hub_light_off',
    'mp_hub_display_icon',
    'mp_hub_display_number',
    'mp_hub_display_text',
    'mp_hub_display_off',
    'mp_sound_volume',
    'mp_wait_until',
    'mp_at_once',
    'mp_stop_program',
    'controls_flow_statements',
    'logic_compare',
    'logic_operation',
    'logic_negate',
    'logic_boolean',
    'mp_color',
    'mp_print',
    'mp_plot',
  ],
  pick(source) {
    const scene = pickKind(source);
    return scene ? { group: 'hub', ...scene } : null;
  },
  draw(svg, scene) {
    switch (scene.kind) {
      case 'program':
        program(svg);
        break;
      case 'when':
        when(svg);
        break;
      case 'text':
        text(svg, scene.text);
        break;
      case 'number':
        number(svg, scene.value);
        break;
      case 'icon':
        icon(svg, scene.icon);
        break;
      case 'lightsOff':
        lightsOff(svg);
        break;
      case 'pixel':
        pixel(svg, scene.column, scene.row, scene.brightness);
        break;
      case 'buttonOff':
        buttonOff(svg);
        break;
      case 'buttonOn':
        buttonOn(svg, scene.colour);
        break;
      case 'volume':
        volume(svg, scene.percent);
        break;
      case 'waitUntil':
        waitUntil(svg);
        break;
      case 'atOnce':
        atOnce(svg, scene.race);
        break;
      case 'stop':
        stopProgram(svg);
        break;
      case 'flow':
        flow(svg, scene.jump);
        break;
      case 'compare':
        compare(svg, scene.op, scene.a, scene.b);
        break;
      case 'operation':
        operation(svg, scene.op);
        break;
      case 'negate':
        negate(svg);
        break;
      case 'boolean':
        boolean(svg, scene.value);
        break;
      case 'colour':
        colour(svg, scene.colour);
        break;
      case 'print':
        print(svg, scene.length);
        break;
      case 'plot':
        plot(svg, scene.name, scene.value);
        break;
    }
  },
};
