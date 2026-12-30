/**
 * The colours a child picks from, by name: a made level's zones and parcels (./learn/scene.ts,
 * ADR 0023) and an area on the Mats page (./mats/mat.ts, ADR 0016). One list, so that "orange" is
 * the same orange on both pages. A file holds the name, never a colour's code: what is not a name
 * on this list is no colour.
 */
export type PaletteColour = 'green' | 'red' | 'blue' | 'yellow' | 'grey' | 'orange' | 'purple';

/** As RGB: bright, plain colours, far apart from each other, from white and from black. */
export const PALETTE_RGB: Readonly<Record<PaletteColour, readonly [number, number, number]>> = {
  green: [46, 164, 79],
  red: [214, 48, 49],
  blue: [41, 98, 216],
  yellow: [247, 201, 40],
  grey: [170, 176, 184],
  orange: [240, 128, 34],
  purple: [133, 77, 186],
};

/** The names, in the order they are offered. */
export const PALETTE: readonly PaletteColour[] = [
  'green',
  'red',
  'blue',
  'yellow',
  'grey',
  'orange',
  'purple',
];

/** The name when it is one of the list's, from a file or from storage; else `null`. */
export const readPaletteColour = (value: unknown): PaletteColour | null =>
  PALETTE.find((each) => each === value) ?? null;

/** A colour of the list as `#rrggbb`. */
export const paletteHex = (colour: PaletteColour): string =>
  `#${PALETTE_RGB[colour].map((part) => part.toString(16).padStart(2, '0')).join('')}`;
