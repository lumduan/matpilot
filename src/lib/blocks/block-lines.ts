/**
 * Which lines of the Python each block made, and which block made a line: what the Blocks page
 * and a Learn level show when a block is selected or a line is pressed (ADR 0045).
 *
 * ./block-edges.ts makes a copy of the program with a comment line before and after the Python of
 * every block that makes any (`#<3`, `#>3`); this module reads that copy. A line belongs to every
 * block whose two comments it stands between, and first of all to the innermost of them. The copy
 * is only read, never shown or run.
 *
 * Which lines belong to a block:
 * - a statement block's own, with those of the blocks inside it, and its comment's;
 * - "define" and "when …": their whole function; "when the program starts": the Main section less
 *   the "when" functions (its `main()`, `try:` and the `finally:` that stops the motors);
 * - a block of "set up" (and "set up" itself), "set movement motors", "set wheel size" and "use
 *   the … controller": the lines they put in Config and Setup, wherever the block itself stands;
 * - a value block (a round or a pointed one) has none of its own: it belongs to the statement
 *   block it sits in.
 * Lines no one block makes belong to none: the imports, the headings, the ports and devices the
 * simple blocks share, the helper functions, and the variables' `= 0`.
 *
 * Pure: no Blockly, no DOM.
 */

/** Lines of a file, 1-based, both ends included. */
export interface LineRange {
  readonly from: number;
  readonly to: number;
}

/** The lines a block made: all in one file, in as many pieces as they are in. */
export interface BlockRanges {
  readonly tabId: string;
  readonly blockId: string;
  /** The file's name, as in the program's files (`main.py`). */
  readonly file: string;
  readonly ranges: readonly LineRange[];
}

/** A file as it is shown, with the innermost block of each line. */
export interface FileOwners {
  readonly name: string;
  readonly code: string;
  /** For line n, `owners[n - 1]`: a place in `BlockLines.blocks`, or -1 for a line of no block. */
  readonly owners: readonly number[];
}

export interface BlockLines {
  readonly blocks: readonly BlockRanges[];
  readonly files: readonly FileOwners[];
  /** The Python of each value block, as it stands in its statement, by `blockKey`. */
  readonly values: ReadonlyMap<string, string>;
}

/** A block of the program: ids are a workspace's own, and each tab is one. */
export interface BlockPlace {
  readonly tabId: string;
  readonly blockId: string;
}

export const blockKey = ({ tabId, blockId }: BlockPlace): string => `${tabId}\u0000${blockId}`;

export const openLine = (n: number): string => `#<${n}`;
export const closeLine = (n: number): string => `#>${n}`;

/**
 * A line that marks where a block's Python starts or ends. No line of a program looks like it: a
 * comment made from a block starts with `# `, and a text in a string stays on its own line.
 */
const EDGE_LINE = /^[ \t]*#([<>])(\d+)$/;

/** Lines in order, as ranges with no blank line at either end. */
function rangesOf(lines: readonly number[], code: readonly string[]): LineRange[] {
  const blank = (line: number) => code[line - 1]!.trim() === '';
  const ranges: { from: number; to: number }[] = [];
  for (const line of lines) {
    const last = ranges[ranges.length - 1];
    if (last && line === last.to + 1) last.to = line;
    else ranges.push({ from: line, to: line });
  }
  for (const range of ranges) {
    while (range.from <= range.to && blank(range.from)) range.from += 1;
    while (range.to >= range.from && blank(range.to)) range.to -= 1;
  }
  return ranges.filter((range) => range.from <= range.to);
}

/**
 * Reads the copy with the comments: `places[n]` is the block of `#<n` and `#>n`. With `plain`,
 * the program's own files, it gives null unless the copy less its comments is exactly them, so
 * nothing is ever marked in Python it does not fit.
 */
export function readBlockLines(
  edged: readonly { readonly name: string; readonly code: string }[],
  places: readonly BlockPlace[],
  values: ReadonlyMap<string, string>,
  plain: readonly { readonly name: string; readonly code: string }[] | null,
): BlockLines | null {
  if (plain && plain.length !== edged.length) return null;
  const blocks: BlockRanges[] = [];
  const files: FileOwners[] = [];
  for (const [at, file] of edged.entries()) {
    const code: string[] = [];
    /** The innermost block's number, for each line. */
    const inner: (number | undefined)[] = [];
    const own = new Map<number, number[]>();
    const open: number[] = [];
    for (const line of file.code.split('\n')) {
      const edge = EDGE_LINE.exec(line);
      if (edge) {
        const n = Number(edge[2]);
        if (edge[1] === '<') open.push(n);
        else if (open.pop() !== n) return null;
        continue;
      }
      code.push(line);
      inner.push(open[open.length - 1]);
      for (const n of new Set(open)) {
        const lines = own.get(n);
        if (lines) lines.push(code.length);
        else own.set(n, [code.length]);
      }
    }
    const text = code.join('\n');
    if (open.length > 0) return null;
    if (plain && (plain[at]!.name !== file.name || plain[at]!.code !== text)) return null;
    const placeOf = new Map<number, number>();
    for (const [n, lines] of own) {
      const ranges = rangesOf(lines, code);
      const place = places[n];
      if (!place || ranges.length === 0) continue;
      placeOf.set(n, blocks.length);
      blocks.push({ tabId: place.tabId, blockId: place.blockId, file: file.name, ranges });
    }
    files.push({
      name: file.name,
      code: text,
      owners: inner.map((n, i) => {
        const block = n === undefined ? undefined : placeOf.get(n);
        if (block === undefined) return -1;
        // A blank line after a block's last one is nobody's.
        const has = blocks[block]!.ranges.some(({ from, to }) => from <= i + 1 && i + 1 <= to);
        return has ? block : -1;
      }),
    });
  }
  return { blocks, files, values };
}

/** The lines of the first of these blocks that has any: a value block, then those it sits in. */
export function linesOfBlock(
  lines: BlockLines,
  tabId: string,
  blockIds: readonly string[],
): BlockRanges | null {
  for (const blockId of blockIds) {
    const found = lines.blocks.find((each) => each.tabId === tabId && each.blockId === blockId);
    if (found) return found;
  }
  return null;
}

/** The innermost block of a line of a file, or null for a line no one block makes. */
export function blockOfLine(lines: BlockLines, file: string, line: number): BlockRanges | null {
  const owner = lines.files.find((each) => each.name === file)?.owners[line - 1] ?? -1;
  return lines.blocks[owner] ?? null;
}

const INDENT = /^[ \t]*/;

/**
 * A block's lines as they read on their own: less the indent they share, the pieces with "…"
 * between them.
 */
export function ownPython(lines: BlockLines, block: BlockRanges): string {
  const code = lines.files.find((each) => each.name === block.file)?.code.split('\n') ?? [];
  const pieces = block.ranges.map(({ from, to }) => {
    const piece = code.slice(from - 1, to);
    const indent = Math.min(
      ...piece.filter((line) => line.trim() !== '').map((line) => INDENT.exec(line)![0].length),
    );
    return piece.map((line) => line.slice(Number.isFinite(indent) ? indent : 0)).join('\n');
  });
  return pieces.join('\n…\n');
}

/** A line longer than this is cut, as one with a long text in it. */
const LINE_LENGTH = 120;

/** At most `most` lines of a piece of Python, then "…". */
export function firstLines(python: string, most: number): string {
  const lines = python.split('\n');
  const shown = lines
    .slice(0, most)
    .map((line) => (line.length > LINE_LENGTH ? `${line.slice(0, LINE_LENGTH)}…` : line));
  return (lines.length > most ? [...shown, '…'] : shown).join('\n');
}
