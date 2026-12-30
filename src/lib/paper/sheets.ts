/**
 * The six sheets of MatPilot on paper (ADR 0053): what one press of Print prints, and their size,
 * which fits an A4 sheet (210 by 297 mm) and a US Letter one (216 by 279 mm) with 10 mm round it.
 */
export const SHEET_WIDTH = 186;
export const SHEET_HEIGHT = 255;

/** The sheets, in the order they print. */
export const SHEET_IDS = ['cards1', 'cards2', 'floor', 'things', 'games1', 'games2'] as const;
export type SheetId = (typeof SHEET_IDS)[number];

/** What one press of Print prints: a set for three children, or the games. */
export const PRINT_SETS = {
  set: ['cards1', 'cards2', 'floor', 'things'],
  games: ['games1', 'games2'],
} as const satisfies Record<string, readonly SheetId[]>;
export type PrintSet = keyof typeof PRINT_SETS;

/** Where the page is, for whoever finds a sheet without it. */
export const PAPER_ADDRESS = 'matpilot.org/docs/on-paper';
