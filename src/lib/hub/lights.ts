/**
 * What a SPIKE Prime hub's 5 × 5 lights show for each command, light by light, as Pybricks v4.1.3
 * (pybricks-micropython commit c860b6a00301fb7c6ecd429da11dcb5a6c557c7a) lights them. This is the one place in
 * MatPilot that says which lights are on: the simulation's hub (../sim/hub-lights.ts) and the
 * blocks' help pictures (../blocks/help/scenes/hub.ts) both read it.
 *
 * - An icon: its picture in `ICONS`, ported from
 *   https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/parameters/pb_type_icon.c#L19-L238
 * - A number: two slim digits side by side (`SLIM_DIGITS`), a middle light at half brightness when
 *   it is below 0, ">" above 99 and "<" below -99:
 *   https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/common/pb_type_lightmatrix.c#L181-L235
 *   A number with a fraction loses it (a C cast, toward 0):
 *   https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/util_mp/pb_obj_helper.c#L18-L25
 * - A letter: the hub's own font (`FONT`), which has the 95 characters from space to "~"; any
 *   other character is an error on the hub:
 *   https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/common/pb_type_lightmatrix.c#L67-L93
 *   The digits and the font are ported from
 *   https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/common/pb_type_lightmatrix_fonts.c#L9-L751
 * - Which way up: with `display.orientation(side)`, every light set after it is turned:
 *   https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/src/light/light_matrix.c#L62-L112
 * - After a program ends, the hub shows a square and which program slot is chosen (`IDLE_LIGHTS`):
 *   https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/sys/hmi_pup.c#L45-L58
 *   called when the hub waits for a program again, at full brightness: #L260-L266 there.
 *   The slot is the first one until somebody presses the hub's arrow buttons (the same file,
 *   #L353-L364, and https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/sys/status.c#L71-L85).
 *
 * This module imports nothing.
 */

/** The lights along one side, and all of them. */
export const LIGHTS_SIDE = 5;
export const LIGHTS_COUNT = LIGHTS_SIDE * LIGHTS_SIDE;

/** 25 brightnesses, 0 to 100 %, row by row from the top left. */
export type Lights = readonly number[];

export const DARK_LIGHTS: Lights = Array<number>(LIGHTS_COUNT).fill(0);

/** Rows of 0 and 1 from the top, as brightnesses. */
const lightsOf = (rows: string): number[] =>
  [...rows.replace(/ /g, '')].map((cell) => (cell === '1' ? 100 : 0));

/** Pybricks' icons that MatPilot's blocks and simulation offer, row by row from the top, 1 lit. */
const ICONS: Readonly<Record<string, string>> = {
  UP: '00100 01110 11111 01110 01110',
  DOWN: '01110 01110 11111 01110 00100',
  LEFT: '00100 01111 11111 01111 00100',
  RIGHT: '00100 11110 11111 11110 00100',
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

/** The slim digits 0 to 9 of `display.number()`, two lights wide. */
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

/** The hub's letters, `display.char()` and `display.text()`: ASCII 32 to 126, 1 lit. */
const FONT: Readonly<Record<string, string>> = {
  ' ': '00000 00000 00000 00000 00000',
  '!': '01000 01000 01000 00000 01000',
  '"': '01010 01010 00000 00000 00000',
  '#': '01010 11111 01010 11111 01010',
  $: '01110 11001 01110 10011 01110',
  '%': '11001 10010 00100 01001 10011',
  '&': '01100 10010 01100 10010 01101',
  "'": '01000 01000 00000 00000 00000',
  '(': '00100 01000 01000 01000 00100',
  ')': '01000 00100 00100 00100 01000',
  '*': '00000 01010 00100 01010 00000',
  '+': '00000 00100 01110 00100 00000',
  ',': '00000 00000 00000 00100 01000',
  '-': '00000 00000 01110 00000 00000',
  '.': '00000 00000 00000 01000 00000',
  '/': '00001 00010 00100 01000 10000',
  '0': '01110 01010 01010 01010 01110',
  '1': '00100 01100 00100 00100 01110',
  '2': '01110 00010 01110 01000 01110',
  '3': '01110 00010 01110 00010 01110',
  '4': '01010 01010 01110 00010 00010',
  '5': '01110 01000 01110 00010 01110',
  '6': '01110 01000 01110 01010 01110',
  '7': '01110 00010 00100 00100 00100',
  '8': '01110 01010 01110 01010 01110',
  '9': '01110 01010 01110 00010 01110',
  ':': '00000 01000 00000 01000 00000',
  ';': '00000 00100 00000 00100 01000',
  '<': '00010 00100 01000 00100 00010',
  '=': '00000 01110 00000 01110 00000',
  '>': '01000 00100 00010 00100 01000',
  '?': '01110 10001 00110 00000 00100',
  '@': '01110 10001 10101 10011 01100',
  A: '01100 10010 11110 10010 10010',
  B: '11100 10010 11100 10010 11100',
  C: '01110 10000 10000 10000 01110',
  D: '11100 10010 10010 10010 11100',
  E: '11110 10000 11100 10000 11110',
  F: '11110 10000 11100 10000 10000',
  G: '01110 10000 10011 10001 01110',
  H: '10010 10010 11110 10010 10010',
  I: '11100 01000 01000 01000 11100',
  J: '11111 00010 00010 10010 01100',
  K: '10010 10100 11000 10100 10010',
  L: '10000 10000 10000 10000 11110',
  M: '10001 11011 10101 10001 10001',
  N: '10001 11001 10101 10011 10001',
  O: '01100 10010 10010 10010 01100',
  P: '11100 10010 11100 10000 10000',
  Q: '01100 10010 10010 01100 00110',
  R: '11100 10010 11100 10010 10001',
  S: '01110 10000 01100 00010 11100',
  T: '11111 00100 00100 00100 00100',
  U: '10010 10010 10010 10010 01100',
  V: '10001 10001 10001 01010 00100',
  W: '10001 10001 10101 11011 10001',
  X: '10010 10010 01100 10010 10010',
  Y: '10001 01010 00100 00100 00100',
  Z: '11110 00100 01000 10000 11110',
  '[': '01110 01000 01000 01000 01110',
  '\\': '10000 01000 00100 00010 00001',
  ']': '01110 00010 00010 00010 01110',
  '^': '00100 01010 00000 00000 00000',
  _: '00000 00000 00000 00000 11111',
  '`': '01000 00100 00000 00000 00000',
  a: '00000 01110 10010 10010 01111',
  b: '10000 10000 11100 10010 11100',
  c: '00000 01110 10000 10000 01110',
  d: '00010 00010 01110 10010 01110',
  e: '01100 10010 11100 10000 01110',
  f: '00110 01000 11100 01000 01000',
  g: '01110 10010 01110 00010 01100',
  h: '10000 10000 11100 10010 10010',
  i: '01000 00000 01000 01000 01000',
  j: '00010 00000 00010 00010 01100',
  k: '10000 10100 11000 10100 10010',
  l: '01000 01000 01000 01000 00110',
  m: '00000 11011 10101 10001 10001',
  n: '00000 11100 10010 10010 10010',
  o: '00000 01100 10010 10010 01100',
  p: '00000 11100 10010 11100 10000',
  q: '00000 01110 10010 01110 00010',
  r: '00000 01110 10000 10000 10000',
  s: '00000 00110 01000 00100 11000',
  t: '01000 01000 01110 01000 00111',
  u: '00000 10010 10010 10010 01111',
  v: '00000 10001 10001 01010 00100',
  w: '00000 10001 10001 10101 11011',
  x: '00000 10010 01100 01100 10010',
  y: '00000 10001 01010 00100 11000',
  z: '00000 11110 00100 01000 11110',
  '{': '00110 00100 01100 00100 00110',
  '|': '01000 01000 01000 01000 01000',
  '}': '11000 01000 01100 01000 11000',
  '~': '00000 00000 01100 00011 00000',
};

/** A letter's lights, or `null` for a character the hub has no picture of. */
export function charLights(char: string): Lights | null {
  return Object.hasOwn(FONT, char) ? lightsOf(FONT[char]!) : null;
}

/** An icon's lights, by its name in `pybricks.parameters.Icon`, or `null` for another name. */
export function iconLights(name: string): Lights | null {
  return Object.hasOwn(ICONS, name) ? lightsOf(ICONS[name]!) : null;
}

/** A number's lights, as `display.number()` shows it. */
export function numberLights(value: number): Lights {
  const whole = Math.trunc(value);
  if (whole > 99) return charLights('>')!;
  if (whole < -99) return charLights('<')!;
  const size = Math.abs(whole);
  const tens = (SLIM_DIGITS[Math.floor(size / 10)] ?? '').split(' ');
  const units = (SLIM_DIGITS[size % 10] ?? '').split(' ');
  // Two lights of the tens, the middle column dark, two of the units.
  const lights = lightsOf(tens.map((row, i) => `${row}0${units[i]}`).join(' '));
  if (whole < 0) lights[12] = 50;
  return lights;
}

/** The side of the hub that `display.orientation()` says is up. */
export type HubSide = 'TOP' | 'BOTTOM' | 'FRONT' | 'BACK' | 'LEFT' | 'RIGHT';

/**
 * Which light (0 to 24, row by row from the top left as the hub lies) a command's row and column
 * light with this side up, or `null` when there is no such light. The firmware keeps only the last
 * 8 bits of a row and a column, and lights nothing, with no error, outside 0 to 4: so -1 is 255,
 * dark, but 256 is 0 again.
 */
export function lightIndex(row: number, column: number, up: HubSide = 'TOP'): number | null {
  const r = Math.trunc(row) & 255;
  const c = Math.trunc(column) & 255;
  const last = LIGHTS_SIDE - 1;
  if (r > last || c > last) return null;
  switch (up) {
    case 'LEFT':
      return (last - c) * LIGHTS_SIDE + r;
    case 'BOTTOM':
    case 'BACK':
      return (last - r) * LIGHTS_SIDE + (last - c);
    case 'RIGHT':
      return c * LIGHTS_SIDE + (last - r);
    default:
      return r * LIGHTS_SIDE + c;
  }
}

/** A whole picture as it lights the hub with this side up. */
export function turnedLights(lights: Lights, up: HubSide): Lights {
  if (up === 'TOP' || up === 'FRONT') return lights;
  const turned = Array<number>(LIGHTS_COUNT).fill(0);
  lights.forEach((value, i) => {
    turned[lightIndex(Math.floor(i / LIGHTS_SIDE), i % LIGHTS_SIDE, up)!] = value;
  });
  return turned;
}

/**
 * How strongly a picture of the hub shows a light, 0 (off) to 1: evenly up to full brightness, but
 * the dimmest light still tells from one that is off. The hub squares a brightness before it goes to
 * the lamp, so to the eye, too, half the number is about half as bright:
 * https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/drv/led/led_array_pwm.c#L34-L35
 */
export const lightShare = (percent: number): number =>
  percent <= 0 ? 0 : 0.35 + (Math.min(100, percent) / 100) * 0.65;

/** The colour of a lit light in every picture of the hub: warm, and seen on white and on dark. */
export const LIT_COLOUR = '#ffb300';

/** What the hub shows once a program has ended: a square, and program slot 1. */
export const IDLE_LIGHTS: Lights = lightsOf('01110 01110 01110 00000 10000');
