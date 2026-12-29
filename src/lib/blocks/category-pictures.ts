/**
 * A little picture for each block category (proposed 2026-12-30: pictures before words). The
 * blocks start in English on the Thai site too (ADR 0029), so for many children the picture is what
 * says what is behind a name. White lines on the category's own colour, in a box of 24 × 24;
 * `./toolbox-category.ts` puts them in the toolbox. This file imports nothing, so a page can show
 * them without Blockly.
 */

/** Drawn as lines unless it says `fill`. */
export interface CategoryPicture {
  readonly lines?: string;
  readonly fill?: string;
}

export const CATEGORY_PICTURES = {
  /** A steering wheel. */
  movement: {
    lines:
      'M12 4a8 8 0 1 1 0 16a8 8 0 0 1 0-16zM4.5 10.5c5-1.5 10-1.5 15 0M12 14v5.5M12 9.5a2.3 2.3 0 1 1 0 4.6a2.3 2.3 0 0 1 0-4.6z',
  },
  /** A motor's round face with its holes. */
  motors: {
    lines: 'M12 3.8a8.2 8.2 0 1 1 0 16.4a8.2 8.2 0 0 1 0-16.4z',
    fill: 'M12 6.6a1.5 1.5 0 1 1 0 3a1.5 1.5 0 0 1 0-3zM12 14.4a1.5 1.5 0 1 1 0 3a1.5 1.5 0 0 1 0-3zM8.1 10.5a1.5 1.5 0 1 1 0 3a1.5 1.5 0 0 1 0-3zM15.9 10.5a1.5 1.5 0 1 1 0 3a1.5 1.5 0 0 1 0-3z',
  },
  /** A sun. */
  light: {
    lines:
      'M12 8a4 4 0 1 1 0 8a4 4 0 0 1 0-8zM12 3v1.8M12 19.2V21M3 12h1.8M19.2 12H21M5.6 5.6l1.3 1.3M17.1 17.1l1.3 1.3M18.4 5.6l-1.3 1.3M6.9 17.1l-1.3 1.3',
  },
  /** A loudspeaker. */
  sound: {
    lines: 'M15.5 9.2a4 4 0 0 1 0 5.6M18 6.6a7.6 7.6 0 0 1 0 10.8',
    fill: 'M4 9.6h3.2L12 5.4v13.2l-4.8-4.2H4z',
  },
  /** Round and round. */
  control: { lines: 'M18.8 9A7.4 7.4 0 1 0 19.4 13.5M19.6 4.6V9.3H14.9' },
  /** A road that divides. */
  conditions: { lines: 'M12 20.5v-7L6.2 7.6M12 13.5l5.8-5.9M5.6 11.6V7h4.6M18.4 11.6V7h-4.6' },
  /** The distance sensor's two eyes. */
  sensors: {
    lines:
      'M5.5 6.8h13a2 2 0 0 1 2 2v6.4a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2V8.8a2 2 0 0 1 2-2zM8.4 9.8a2.2 2.2 0 1 1 0 4.4a2.2 2.2 0 0 1 0-4.4zM15.6 9.8a2.2 2.2 0 1 1 0 4.4a2.2 2.2 0 0 1 0-4.4z',
  },
  /** A pin on a map. */
  where: {
    lines:
      'M12 20.5C7.8 15.9 6 12.7 6 9.9a6 6 0 0 1 12 0c0 2.8-1.8 6-6 10.6zM12 7.8a2.2 2.2 0 1 1 0 4.4a2.2 2.2 0 0 1 0-4.4z',
  },
  /** A game controller. */
  controller: {
    lines:
      'M7.6 7.4h8.8c2.3 0 3.7 2.4 4.3 6.3c.4 3-2.3 4-4 1.8l-1.1-1.3H8.4l-1.1 1.3c-1.7 2.2-4.4 1.2-4-1.8c.6-3.9 2-6.3 4.3-6.3zM8.6 9.4v2.8M7.2 10.8H10',
    fill: 'M15.6 9.6a1.2 1.2 0 1 1 0 2.4a1.2 1.2 0 0 1 0-2.4z',
  },
  /** Something said. */
  messages: {
    lines:
      'M5.8 5h12.4a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-6.4L7.6 19.6V16H5.8a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z',
    fill: 'M8.3 9.4a1.2 1.2 0 1 1 0 2.4a1.2 1.2 0 0 1 0-2.4zM12 9.4a1.2 1.2 0 1 1 0 2.4a1.2 1.2 0 0 1 0-2.4zM15.7 9.4a1.2 1.2 0 1 1 0 2.4a1.2 1.2 0 0 1 0-2.4z',
  },
  /** Plus, minus, times, equals. */
  operators: {
    lines:
      'M7.5 4.6v5.8M4.6 7.5h5.8M13.6 7.5h5.8M5.4 14.5l4.2 4.2M9.6 14.5l-4.2 4.2M13.6 15.2h5.8M13.6 18.2h5.8',
  },
  /** A box to keep one thing in. */
  variables: { lines: 'M4 9.2L12 13l8-3.8M4 9.2L12 5.4l8 3.8v6.6L12 19.6l-8-3.8zM12 13v6.6' },
  /** Several things in a row. */
  lists: {
    lines: 'M9.5 6.5H20M9.5 12H20M9.5 17.5H20',
    fill: 'M4 5.1h2.8v2.8H4zM4 10.6h2.8v2.8H4zM4 16.1h2.8v2.8H4z',
  },
  /** A block of one's own. */
  functions: {
    lines: 'M4 6.5h3.2l1.6 2h3l1.6-2H20v9.6h-6.6l-1.6 2h-3l-1.6-2H4z',
  },
  /** Two sliders. */
  advanced: {
    lines:
      'M4 7.5h7.4M16.6 7.5H20M4 16.5h3.4M12.6 16.5H20M14 4.9a2.6 2.6 0 1 1 0 5.2a2.6 2.6 0 0 1 0-5.2zM10 13.9a2.6 2.6 0 1 1 0 5.2a2.6 2.6 0 0 1 0-5.2z',
  },
  /** A plug. */
  setup: { lines: 'M9 3.8v4.4M15 3.8v4.4M6.6 8.2h10.8v3.6a5.4 5.4 0 0 1-10.8 0zM12 17.2v3.4' },
  /** Three dots. */
  other: {
    fill: 'M6 10.2a1.8 1.8 0 1 1 0 3.6a1.8 1.8 0 0 1 0-3.6zM12 10.2a1.8 1.8 0 1 1 0 3.6a1.8 1.8 0 0 1 0-3.6zM18 10.2a1.8 1.8 0 1 1 0 3.6a1.8 1.8 0 0 1 0-3.6z',
  },
} as const satisfies Record<string, CategoryPicture>;

export type CategoryPictureName = keyof typeof CATEGORY_PICTURES;
