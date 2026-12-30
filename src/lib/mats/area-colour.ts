/**
 * The colour of an area's little picture on the Mat tab (the maintainer's ask of 2026-12-30): the
 * colour the mat itself has there, so that a child finds the red house's row by its red. Read from
 * the mat's picture, and nothing else: the area keeps no colour of its own, and its file none.
 */
import type { AreaKind } from './mat';

type Rgb = readonly [number, number, number];

/** Pixels as a canvas gives them: four numbers each, the last its opacity. */
interface Pixels {
  readonly width: number;
  readonly height: number;
  readonly data: Uint8ClampedArray;
}

/** A square of a colour, and what is drawn on it. */
export interface PictureColour {
  readonly fill: string;
  readonly ink: string;
}

export const WHITE_INK = '#ffffff';
export const DARK_INK = '#3a2800';
/** White drawn on less than this is hard to see (WCAG 1.4.11 asks 3:1 of a picture). */
const MIN_CONTRAST = 3;

/** Where the mat has no clear colour (white, grey or black), or no picture yet: the kind's. */
export const KIND_COLOURS: Readonly<Record<AreaKind, string>> = {
  start: '#1a7f52',
  target: '#1677a8',
  // The sign itself is red, on white, as on a road.
  avoid: '#ffffff',
  object: '#b45309',
  other: '#4b5563',
};
export const KEEP_OUT: PictureColour = { fill: '#ffffff', ink: '#d3222a' };

/** The hues a colour is counted in, each 15° wide. */
const HUES = 24;
/** How far apart a colour's strongest and weakest part are at least (of 255), and as a share. */
const MIN_CHROMA = 48;
const MIN_SATURATION = 0.28;
/** Less of the area than this is a line or a letter on it, not its colour. */
const MIN_SHARE = 0.12;

function luminance(colour: Rgb): number {
  const [r, g, b] = colour.map((part) => {
    const x = part / 255;
    return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

const hexOf = (colour: Rgb) =>
  `#${colour.map((part) => Math.round(part).toString(16).padStart(2, '0')).join('')}`;
const rgbOf = (hex: string): Rgb => [
  parseInt(hex.slice(1, 3), 16),
  parseInt(hex.slice(3, 5), 16),
  parseInt(hex.slice(5, 7), 16),
];

/** How far apart two colours are to the eye, from 1 to 21 (WCAG 2). Each `#rrggbb`. */
export function contrast(a: string, b: string): number {
  const [low, high] = [luminance(rgbOf(a)), luminance(rgbOf(b))].sort((x, y) => x - y) as [
    number,
    number,
  ];
  return (high + 0.05) / (low + 0.05);
}

/** White on a colour, or dark where white would be hard to see (on yellow). */
export const inkOn = (fill: string): string =>
  contrast(fill, WHITE_INK) >= MIN_CONTRAST ? WHITE_INK : DARK_INK;

/**
 * The most common clearly coloured shade in a picture: greys, black and white are passed over, the
 * rest counted by hue, and the fullest hue with its two neighbours is mixed. `null` when hardly any
 * of the picture has a colour.
 */
export function commonColour(pixels: Pixels): Rgb | null {
  const count = new Float64Array(HUES);
  const sums = [new Float64Array(HUES), new Float64Array(HUES), new Float64Array(HUES)] as const;
  const { data } = pixels;
  for (let i = 0; i + 3 < data.length; i += 4) {
    if (data[i + 3]! < 128) continue;
    const r = data[i]!;
    const g = data[i + 1]!;
    const b = data[i + 2]!;
    const high = Math.max(r, g, b);
    const chroma = high - Math.min(r, g, b);
    if (chroma < MIN_CHROMA || chroma / high < MIN_SATURATION) continue;
    const sixth =
      high === r
        ? ((g - b) / chroma + 6) % 6
        : high === g
          ? (b - r) / chroma + 2
          : (r - g) / chroma + 4;
    const hue = Math.floor((sixth / 6) * HUES) % HUES;
    count[hue]! += 1;
    sums[0][hue]! += r;
    sums[1][hue]! += g;
    sums[2][hue]! += b;
  }
  const around = (list: Float64Array, hue: number) =>
    list[(hue + HUES - 1) % HUES]! + list[hue]! + list[(hue + 1) % HUES]!;
  let best = 0;
  for (let hue = 1; hue < HUES; hue += 1) {
    if (around(count, hue) > around(count, best)) best = hue;
  }
  const found = around(count, best);
  if (found === 0 || found < pixels.width * pixels.height * MIN_SHARE) return null;
  return [
    Math.round(around(sums[0], best) / found),
    Math.round(around(sums[1], best) / found),
    Math.round(around(sums[2], best) / found),
  ];
}

/** An area's colour: the sign for Keep out, else the mat's own colour there, else the kind's. */
export function areaColour(pixels: Pixels | null, kind: AreaKind): PictureColour {
  if (kind === 'avoid') return KEEP_OUT;
  const own = pixels && commonColour(pixels);
  const fill = own ? hexOf(own) : KIND_COLOURS[kind];
  return { fill, ink: inkOn(fill) };
}
