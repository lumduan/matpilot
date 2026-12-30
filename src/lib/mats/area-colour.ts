/**
 * The colour of an area's little picture on the Mat tab (the maintainer's asks of 2026-12-30): the
 * one chosen for it (`MatArea.colour`, a name from ../palette.ts), and until one is chosen the
 * colour the mat itself has there, read from its picture, so that a child finds the red house's row
 * by its red.
 */
import { paletteHex, type PaletteColour } from '../palette';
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
/** The colour round an area is its own too only where it fills this much of it. */
const MOST = 0.5;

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

/** How many of a picture's pixels have each hue, and the sums of their red, green and blue. */
interface HueCounts {
  readonly count: Float64Array;
  readonly sums: readonly [Float64Array, Float64Array, Float64Array];
  /** Every pixel that is not see-through, the greys, black and white too. */
  readonly all: number;
}

function countHues(pixels: Pixels): HueCounts {
  const count = new Float64Array(HUES);
  const sums = [new Float64Array(HUES), new Float64Array(HUES), new Float64Array(HUES)] as const;
  const { data } = pixels;
  let all = 0;
  for (let i = 0; i + 3 < data.length; i += 4) {
    if (data[i + 3]! < 128) continue;
    all += 1;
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
  return { count, sums, all };
}

/** A hue and its two neighbours. */
const near = (hue: number) => [(hue + HUES - 1) % HUES, hue, (hue + 1) % HUES] as const;
const together = (list: Float64Array, hue: number) =>
  near(hue).reduce((sum, each) => sum + list[each]!, 0);

/** The fullest hue with its neighbours; `null` when hardly any of the picture has a colour. */
function fullestHue({ count, all }: HueCounts): number | null {
  let best = 0;
  for (let hue = 1; hue < HUES; hue += 1) {
    if (together(count, hue) > together(count, best)) best = hue;
  }
  const found = together(count, best);
  return found === 0 || found < all * MIN_SHARE ? null : best;
}

/**
 * The most common clearly coloured shade in a picture: greys, black and white are passed over, the
 * rest counted by hue, and the fullest hue with its two neighbours is mixed. `null` when hardly any
 * of the picture has a colour.
 *
 * `around` is what lies round the area. A rectangle drawn over a white road takes in some of the
 * grass beside it, and the grass is not the road's colour: the colour round the area is passed
 * over too, unless it fills most of the area.
 */
export function commonColour(pixels: Pixels, around: Pixels | null = null): Rgb | null {
  const inside = countHues(pixels);
  const outside = around && fullestHue(countHues(around));
  if (outside !== null && together(inside.count, outside) < inside.all * MOST) {
    for (const hue of near(outside)) inside.count[hue] = 0;
  }
  const best = fullestHue(inside);
  if (best === null) return null;
  // Only the hues still counted: one passed over beside the best has pixels no longer counted.
  const counted = near(best).filter((hue) => inside.count[hue]! > 0);
  const mix = (list: Float64Array) =>
    Math.round(counted.reduce((sum, hue) => sum + list[hue]!, 0) / together(inside.count, best));
  return [mix(inside.sums[0]), mix(inside.sums[1]), mix(inside.sums[2])];
}

/** A colour of the palette as an area's picture has it. */
export const chosenColour = (colour: PaletteColour): PictureColour => {
  const fill = paletteHex(colour);
  return { fill, ink: inkOn(fill) };
};

/** What the mat's picture has in an area, and in a strip round it. */
export interface AreaPixels {
  readonly inside: Pixels;
  readonly around: Pixels;
}

/**
 * An area's colour: the sign for Keep out, else the one chosen, else the mat's own colour there,
 * else the kind's.
 */
export function areaColour(
  pixels: AreaPixels | null,
  kind: AreaKind,
  chosen?: PaletteColour | undefined,
): PictureColour {
  if (kind === 'avoid') return KEEP_OUT;
  if (chosen) return chosenColour(chosen);
  const own = pixels && commonColour(pixels.inside, pixels.around);
  const fill = own ? hexOf(own) : KIND_COLOURS[kind];
  return { fill, ink: inkOn(fill) };
}
