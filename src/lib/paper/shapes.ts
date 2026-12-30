/**
 * The outlines of the cards of MatPilot on paper (ADR 0053), in millimetres: a notch in the upper
 * edge and a bump on the lower one, as the blocks on the screen have, with straight sides so that
 * small hands can cut them. The bump of one card is the notch of the next, exactly: one cut makes
 * both. A page's drawing needs no Blockly for this.
 *
 * Every outline is a list of corners, clockwise as seen (y goes down, as on a page).
 */

/** The height of a card, and so of a row on the sheet. */
export const ROW_MM = 26;
/** The width of a column, of the start card, and of "repeat" and "if". */
export const COLUMN_MM = 92;
/** The width of the side of "repeat" and "if": the cards inside begin after it. */
export const SPINE_MM = 12;
/** The notch: where it begins and ends, how far its sides lean in, and how deep it is. */
export const NOTCH = { from: 13, to: 33, lean: 3.5, deep: 4.5 } as const;

export type Point = readonly [number, number];

/** Along an upper edge from x = left to right, down into the notch and up again. */
const over = (left: number, right: number, y: number, notchAt = left): Point[] => [
  [left, y],
  [notchAt + NOTCH.from, y],
  [notchAt + NOTCH.from + NOTCH.lean, y + NOTCH.deep],
  [notchAt + NOTCH.to - NOTCH.lean, y + NOTCH.deep],
  [notchAt + NOTCH.to, y],
  [right, y],
];
/** Along a lower edge from right to left, round the bump. */
const under = (left: number, right: number, y: number, bumpAt = left): Point[] => [
  [right, y],
  [bumpAt + NOTCH.to, y],
  [bumpAt + NOTCH.to - NOTCH.lean, y + NOTCH.deep],
  [bumpAt + NOTCH.from + NOTCH.lean, y + NOTCH.deep],
  [bumpAt + NOTCH.from, y],
  [left, y],
];

/** A card that holds no others, its upper left corner at (x, y). */
export const stepShape = (x: number, y: number, right: number): Point[] => [
  ...over(x, right, y),
  ...under(x, right, y + ROW_MM),
];

/** How far the start card reaches above its row: its round top. */
export const HAT_MM = 6;
/** The start card: no notch, for nothing goes above it. */
export const startShape = (x: number, y: number): Point[] => [
  [x, y - HAT_MM],
  [x + COLUMN_MM, y - HAT_MM],
  ...under(x, x + COLUMN_MM, y + ROW_MM),
];

/** The start card's block inside its piece: a cap on its upper edge, as on the screen. */
export const startBlock = (x: number, y: number): Point[] => [
  ...Array.from({ length: 13 }, (_, step): Point => {
    const along = step / 12;
    return [x + along * 46, y - (HAT_MM - 0.5) * Math.sin(along * Math.PI) ** 0.8];
  }),
  [x + COLUMN_MM, y],
  ...under(x, x + COLUMN_MM, y + ROW_MM),
];

/**
 * "repeat" is two pieces: an arm with half of the side going down, and an arm with the other half
 * going up. The halves lie over each other, so that the block is as high as what is inside it, from
 * one card to `inside` cards.
 */
export function repeatShapes(x: number, y: number, inside: number): readonly [Point[], Point[]] {
  const right = x + COLUMN_MM;
  const first = y + ROW_MM;
  const last = first + inside * ROW_MM;
  const cut = first + (inside * ROW_MM) / 2;
  const side = x + SPINE_MM;
  return [
    [...over(x, right, y), ...under(side, right, first), [side, cut], [x, cut]],
    [[x, cut], [side, cut], ...over(side, right, last), ...under(x, right, last + ROW_MM)],
  ];
}

/** "if … else …": one piece with two mouths. */
export function ifShape(x: number, y: number, yes: number, no: number): Point[] {
  const right = x + COLUMN_MM;
  const side = x + SPINE_MM;
  const middle = y + (1 + yes) * ROW_MM;
  const last = middle + (1 + no) * ROW_MM;
  return [
    ...over(x, right, y),
    ...under(side, right, y + ROW_MM),
    ...over(side, right, middle),
    ...under(side, right, middle + ROW_MM),
    ...over(side, right, last),
    ...under(x, right, last + ROW_MM),
  ];
}

/** An outline as an SVG path. */
export const outline = (points: readonly Point[]): string =>
  `M${points.map(([x, y]) => `${round(x)} ${round(y)}`).join('L')}Z`;

const round = (value: number) => Math.round(value * 100) / 100;

/** The outline `by` mm further in: the coloured edge of the block, clear of the scissors. */
export function inset(points: readonly Point[], by: number): Point[] {
  const corners = points.filter(
    (point, index) => !same(point, points[(index + 1) % points.length]!),
  );
  const edges = corners.map((from, index) => {
    const to = corners[(index + 1) % corners.length]!;
    const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const along: Point = [(to[0] - from[0]) / length, (to[1] - from[1]) / length];
    // Clockwise with y down: the inside is to the right of the way along the edge.
    return { at: [from[0] - along[1] * by, from[1] + along[0] * by] as Point, along };
  });
  return edges.map((edge, index) => {
    const before = edges[(index + edges.length - 1) % edges.length]!;
    const cross = before.along[0] * edge.along[1] - before.along[1] * edge.along[0];
    if (Math.abs(cross) < 1e-9) return edge.at;
    const dx = edge.at[0] - before.at[0];
    const dy = edge.at[1] - before.at[1];
    const t = (dx * edge.along[1] - dy * edge.along[0]) / cross;
    return [before.at[0] + before.along[0] * t, before.at[1] + before.along[1] * t];
  });
}
const same = (a: Point, b: Point) => a[0] === b[0] && a[1] === b[1];

/** An outline as an SVG path with its corners rounded. */
export function rounded(points: readonly Point[], radius: number): string {
  const parts = points.map((corner, index) => {
    const before = points[(index + points.length - 1) % points.length]!;
    const after = points[(index + 1) % points.length]!;
    const [inX, inY] = toward(corner, before, radius);
    const [outX, outY] = toward(corner, after, radius);
    return `${index === 0 ? 'M' : 'L'}${round(inX)} ${round(inY)}Q${round(corner[0])} ${round(corner[1])} ${round(outX)} ${round(outY)}`;
  });
  return `${parts.join('')}Z`;
}
/** The point `by` from a corner toward the next one, half way at most. */
function toward(from: Point, to: Point, by: number): Point {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const part = Math.min(by / length, 0.5);
  return [from[0] + (to[0] - from[0]) * part, from[1] + (to[1] - from[1]) * part];
}
