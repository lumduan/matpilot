/**
 * A QR code for a shared program's link (ADR 0042, D6), written from the rules of the standard,
 * ISO/IEC 18004: byte mode only (a link is ASCII), every version (1 to 40) and every error level.
 * No library and nothing fetched: the site draws the code itself.
 *
 * How a code is made: the text's bytes, with their mode and length in front and padding behind,
 * are cut into blocks; each block gets its Reed-Solomon codewords; the blocks are laid out in turn
 * over the free modules (a module is one small square); and of the eight masks the one whose
 * picture is easiest to read is kept.
 *
 * `qr.test.ts` checks it against the standard's own worked examples and reads every version and
 * level back with a small reader of its own.
 */

/** How much of the code may be spoiled and still be read: about 7, 15, 25 and 30 %. */
export type QrLevel = 'L' | 'M' | 'Q' | 'H';

export const QR_LEVELS: readonly QrLevel[] = ['L', 'M', 'Q', 'H'];

export interface QrCode {
  /** 1 to 40: how big the code is. */
  readonly version: number;
  readonly level: QrLevel;
  /** The mask chosen, 0 to 7. */
  readonly mask: number;
  /** Modules on a side: 17 + 4 × version. */
  readonly size: number;
  /** Rows of modules, top to bottom: 1 is dark. */
  readonly rows: readonly Uint8Array[];
}

export const QR_MAX_VERSION = 40;

/** The light border a reader needs round the code, in modules (the standard's quiet zone). */
export const QR_QUIET = 4;

/** Error correction codewords in each block, for versions 1 to 40 (the standard's Table 9). */
const EC_PER_BLOCK: Readonly<Record<QrLevel, readonly number[]>> = {
  L: [
    7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30,
    26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30,
  ],
  M: [
    10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28,
    28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28,
  ],
  Q: [
    13, 22, 18, 26, 18, 24, 18, 22, 20, 24, 28, 26, 24, 20, 30, 24, 28, 28, 26, 30, 28, 30, 30, 30,
    30, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30,
  ],
  H: [
    17, 28, 22, 16, 22, 28, 26, 26, 24, 28, 24, 28, 22, 24, 24, 30, 28, 28, 26, 28, 30, 24, 30, 30,
    30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30,
  ],
};

/** Blocks, for versions 1 to 40 (the standard's Table 9). */
const BLOCKS: Readonly<Record<QrLevel, readonly number[]>> = {
  L: [
    1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15,
    16, 17, 18, 19, 19, 20, 21, 22, 24, 25,
  ],
  M: [
    1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25,
    26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49,
  ],
  Q: [
    1, 1, 2, 2, 4, 4, 6, 6, 8, 8, 8, 10, 12, 16, 12, 17, 16, 18, 21, 20, 23, 23, 25, 27, 29, 34, 34,
    35, 38, 40, 43, 45, 48, 51, 53, 56, 59, 62, 65, 68,
  ],
  H: [
    1, 1, 2, 4, 4, 4, 5, 6, 8, 8, 11, 11, 16, 16, 18, 16, 19, 21, 25, 25, 25, 34, 30, 32, 35, 37,
    40, 42, 45, 48, 51, 54, 57, 60, 63, 66, 70, 74, 77, 81,
  ],
};

/** The two bits that name each level in the code's format (the standard's Table 12). */
const LEVEL_BITS: Readonly<Record<QrLevel, number>> = { L: 0b01, M: 0b00, Q: 0b11, H: 0b10 };

const sizeOf = (version: number) => 17 + 4 * version;

/** The rows (and columns) the alignment patterns' middles stand on (the standard's Annex E). */
export function alignmentCentres(version: number): readonly number[] {
  if (version === 1) return [];
  const count = Math.floor(version / 7) + 2;
  const last = sizeOf(version) - 7;
  // Even steps back from the last one; what is left over goes to the first gap, from 6.
  const step = version === 32 ? 26 : 2 * Math.ceil((last - 6) / (2 * (count - 1)));
  const centres = Array.from({ length: count - 1 }, (_, i) => last - i * step).reverse();
  return [6, ...centres];
}

/** The codewords a version holds, error correction included. */
function totalCodewords(version: number): number {
  const size = sizeOf(version);
  // Every module, less the three finder patterns with their light edges, the two timing lines,
  // and the format's modules with the one that is always dark.
  let modules = size * size - 3 * 64 - 2 * (size - 16) - 31;
  if (version > 1) {
    const across = Math.floor(version / 7) + 2;
    // The alignment patterns, 25 modules each; those on a timing line share 5 with it.
    modules -= (across * across - 3) * 25 - (across - 2) * 2 * 5;
  }
  if (version >= 7) modules -= 2 * 18;
  return Math.floor(modules / 8);
}

/** How a version's codewords are cut at a level: its blocks, and each one's error codewords. */
export const qrBlocks = (version: number, level: QrLevel) => ({
  blocks: BLOCKS[level][version - 1]!,
  errorsEach: EC_PER_BLOCK[level][version - 1]!,
});

/** The bytes of text a version holds at a level. */
export function qrCapacity(version: number, level: QrLevel): number {
  const { blocks, errorsEach } = qrBlocks(version, level);
  const data = totalCodewords(version) - blocks * errorsEach;
  // In front of the text: 4 bits for the mode and 8 or 16 for its length; behind it, 4 to end it.
  return data - (version < 10 ? 2 : 3);
}

// --- Reed-Solomon codewords, over the numbers 0 to 255 with x^8 + x^4 + x^3 + x^2 + 1 ----------

const EXP = new Uint8Array(255);
const LOG = new Uint8Array(256);
for (let i = 0, value = 1; i < 255; i += 1) {
  EXP[i] = value;
  LOG[value] = i;
  value = value & 0x80 ? (value << 1) ^ 0x11d : value << 1;
}

const times = (a: number, b: number) => (a === 0 || b === 0 ? 0 : EXP[(LOG[a]! + LOG[b]!) % 255]!);

/** The generator polynomial with `count` roots, its leading 1 left out, highest power first. */
function generator(count: number): Uint8Array {
  let poly = new Uint8Array([1]);
  for (let root = 0; root < count; root += 1) {
    const next = new Uint8Array(poly.length + 1);
    poly.forEach((value, i) => {
      next[i]! ^= value;
      next[i + 1]! ^= times(value, EXP[root]!);
    });
    poly = next;
  }
  return poly.slice(1);
}

/** The error correction codewords of a block's data. */
export function errorCodewords(data: Uint8Array, count: number): Uint8Array {
  const divisor = generator(count);
  const rest = new Uint8Array(count);
  for (const byte of data) {
    const factor = byte ^ rest[0]!;
    rest.copyWithin(0, 1);
    rest[count - 1] = 0;
    divisor.forEach((value, i) => {
      rest[i]! ^= times(value, factor);
    });
  }
  return rest;
}

/** The text's bytes with their mode, length and padding: all the data codewords. */
function dataCodewords(bytes: Uint8Array, version: number, level: QrLevel): Uint8Array {
  const capacity = qrCapacity(version, level) + (version < 10 ? 2 : 3);
  const out = new Uint8Array(capacity);
  let bit = 0;
  const put = (value: number, length: number) => {
    for (let i = length - 1; i >= 0; i -= 1, bit += 1) {
      if ((value >> i) & 1) out[bit >> 3]! |= 0x80 >> (bit & 7);
    }
  };
  put(0b0100, 4);
  put(bytes.length, version < 10 ? 8 : 16);
  for (const byte of bytes) put(byte, 8);
  // Four 0 bits end the text; with the 4 bits of the mode they fill a whole byte.
  put(0, 4);
  for (let i = bit >> 3, pad = 0xec; i < capacity; i += 1, pad ^= 0xec ^ 0x11) out[i] = pad;
  return out;
}

/** The data cut into blocks, each with its error codewords, the blocks' bytes taken in turn. */
function allCodewords(data: Uint8Array, version: number, level: QrLevel): Uint8Array {
  const { blocks, errorsEach } = qrBlocks(version, level);
  const shortLength = Math.floor(data.length / blocks);
  const longBlocks = data.length % blocks;
  const parts: Uint8Array[] = [];
  for (let i = 0, start = 0; i < blocks; i += 1) {
    const length = shortLength + (i >= blocks - longBlocks ? 1 : 0);
    parts.push(data.subarray(start, start + length));
    start += length;
  }
  const checks = parts.map((part) => errorCodewords(part, errorsEach));
  const out: number[] = [];
  for (let i = 0; i <= shortLength; i += 1) {
    for (const part of parts) if (i < part.length) out.push(part[i]!);
  }
  for (let i = 0; i < errorsEach; i += 1) for (const check of checks) out.push(check[i]!);
  return Uint8Array.from(out);
}

// --- The picture ------------------------------------------------------------------------------

/** `value` with its check bits behind it: the rest after dividing by `divisor`. */
function withCheckBits(value: number, divisor: number, bits: number): number {
  let rest = value << bits;
  for (let i = 31 - Math.clz32(rest); rest >= 1 << bits; i = 31 - Math.clz32(rest)) {
    rest ^= divisor << (i - bits);
  }
  return (value << bits) | rest;
}

/** The 15 bits that tell a reader the level and the mask. */
export const formatBits = (level: QrLevel, mask: number): number =>
  withCheckBits((LEVEL_BITS[level] << 3) | mask, 0b101_0011_0111, 10) ^ 0b101_0100_0001_0010;

/** The 18 bits that tell a reader the version, from version 7 up. */
export const versionBits = (version: number): number =>
  withCheckBits(version, 0b1_1111_0010_0101, 12);

/** The eight masks (the standard's Table 10): where one is true, the module is turned over. */
export const QR_MASKS: readonly ((row: number, column: number) => boolean)[] = [
  (r, c) => (r + c) % 2 === 0,
  (r) => r % 2 === 0,
  (_, c) => c % 3 === 0,
  (r, c) => (r + c) % 3 === 0,
  (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
  (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
  (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
  (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
];

interface Grid {
  readonly size: number;
  readonly rows: Uint8Array[];
  /** 1 where a pattern of the standard stands, so no data goes there. */
  readonly fixed: readonly Uint8Array[];
}

/** An empty code with its fixed patterns; the format's places are kept free for later. */
function emptyGrid(version: number): Grid {
  const size = sizeOf(version);
  const make = () => Array.from({ length: size }, () => new Uint8Array(size));
  const grid: Grid = { size, rows: make(), fixed: make() };
  const set = (row: number, column: number, dark: boolean) => {
    if (row < 0 || column < 0 || row >= size || column >= size) return;
    grid.rows[row]![column] = dark ? 1 : 0;
    grid.fixed[row]![column] = 1;
  };
  /** Square rings round a middle, dark except those `light`, out to `reach`. */
  const rings = (row: number, column: number, reach: number, light: readonly number[]) => {
    for (let r = -reach; r <= reach; r += 1) {
      for (let c = -reach; c <= reach; c += 1) {
        set(row + r, column + c, !light.includes(Math.max(Math.abs(r), Math.abs(c))));
      }
    }
  };
  // The timing lines, then the three finder patterns (with their light edge) over their ends.
  for (let i = 0; i < size; i += 1) {
    set(6, i, i % 2 === 0);
    set(i, 6, i % 2 === 0);
  }
  for (const [row, column] of [
    [3, 3],
    [3, size - 4],
    [size - 4, 3],
  ] as const) {
    rings(row, column, 4, [2, 4]);
  }
  const centres = alignmentCentres(version);
  const last = centres.length - 1;
  centres.forEach((row, i) =>
    centres.forEach((column, j) => {
      const onFinder = (i === 0 && (j === 0 || j === last)) || (i === last && j === 0);
      if (!onFinder) rings(row, column, 2, [1]);
    }),
  );
  putFormat(grid, 0);
  if (version >= 7) {
    const bits = versionBits(version);
    for (let i = 0; i < 18; i += 1) {
      const dark = ((bits >> i) & 1) === 1;
      const far = size - 11 + (i % 3);
      const near = Math.floor(i / 3);
      set(near, far, dark);
      set(far, near, dark);
    }
  }
  return grid;
}

/** Writes the format's bits in both of their places, and the module that is always dark. */
function putFormat(grid: Grid, bits: number): void {
  const { size, rows, fixed } = grid;
  const set = (row: number, column: number, dark: number) => {
    rows[row]![column] = dark;
    fixed[row]![column] = 1;
  };
  for (let i = 0; i < 15; i += 1) {
    const dark = (bits >> i) & 1;
    // Round the top left finder pattern: down column 8, then back along row 8, past the timing.
    if (i < 6) set(i, 8, dark);
    else if (i < 8) set(i + 1, 8, dark);
    else if (i === 8) set(8, 7, dark);
    else set(8, 14 - i, dark);
    // And beside the other two.
    if (i < 8) set(8, size - 1 - i, dark);
    else set(size - 15 + i, 8, dark);
  }
  set(size - 8, 8, 1);
}

/** The free modules in the order the codewords fill them: up and down in pairs of columns. */
export function dataOrder(
  size: number,
  isFixed: (row: number, column: number) => boolean,
): [row: number, column: number][] {
  const order: [number, number][] = [];
  let up = true;
  for (let right = size - 1; right > 0; right -= 2) {
    // The timing column belongs to no pair.
    if (right === 6) right = 5;
    for (let i = 0; i < size; i += 1) {
      const row = up ? size - 1 - i : i;
      for (const column of [right, right - 1]) {
        if (!isFixed(row, column)) order.push([row, column]);
      }
    }
    up = !up;
  }
  return order;
}

/** How hard a picture is to read, by the standard's four rules: less is better. */
function penalty({ size, rows }: Pick<Grid, 'size' | 'rows'>): number {
  let score = 0;
  let dark = 0;
  const line = (at: (i: number) => number) => {
    let run = 0;
    let before = -1;
    let eleven = 0;
    for (let i = 0; i < size; i += 1) {
      const value = at(i);
      run = value === before ? run + 1 : 1;
      before = value;
      if (run === 5) score += 3;
      else if (run > 5) score += 1;
      // The last eleven modules: a stretch like a finder pattern, with light on one side of it.
      eleven = ((eleven << 1) | value) & 0b111_1111_1111;
      if (i >= 10 && (eleven === 0b101_1101_0000 || eleven === 0b000_0101_1101)) score += 40;
    }
  };
  for (let i = 0; i < size; i += 1) {
    line((j) => rows[i]![j]!);
    line((j) => rows[j]![i]!);
  }
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      const value = rows[r]![c]!;
      dark += value;
      if (
        r + 1 < size &&
        c + 1 < size &&
        value === rows[r]![c + 1] &&
        value === rows[r + 1]![c] &&
        value === rows[r + 1]![c + 1]
      ) {
        score += 3;
      }
    }
  }
  // Ten for every whole 5 % away from half dark.
  return score + 10 * Math.floor(Math.abs((dark * 100) / (size * size) - 50) / 5);
}

/** A code of exactly this version and level. The text must fit (`qrCapacity`). */
export function drawQr(bytes: Uint8Array, version: number, level: QrLevel): QrCode {
  if (bytes.length > qrCapacity(version, level)) throw new RangeError('The text does not fit.');
  const grid = emptyGrid(version);
  const { size, rows, fixed } = grid;
  const order = dataOrder(size, (row, column) => fixed[row]![column] === 1);
  const codewords = allCodewords(dataCodewords(bytes, version, level), version, level);
  // The few modules left over after the last codeword stay light.
  order.forEach(([row, column], i) => {
    rows[row]![column] = ((codewords[i >> 3] ?? 0) >> (7 - (i & 7))) & 1;
  });
  let best: { score: number; mask: number; rows: readonly Uint8Array[] } | null = null;
  for (const [mask, turns] of QR_MASKS.entries()) {
    const masked: Grid = { size, fixed, rows: rows.map((row) => row.slice()) };
    for (const [row, column] of order) {
      if (turns(row, column)) masked.rows[row]![column]! ^= 1;
    }
    putFormat(masked, formatBits(level, mask));
    const score = penalty(masked);
    if (best === null || score < best.score) best = { score, mask, rows: masked.rows };
  }
  return { version, level, mask: best!.mask, size, rows: best!.rows };
}

/**
 * The code for a text: the smallest version it fits (big squares are read from further away), at
 * the highest error level that still fits it. `null` when it needs more than `maxVersion`.
 */
export function qrCode(text: string, maxVersion: number = QR_MAX_VERSION): QrCode | null {
  const bytes = new TextEncoder().encode(text);
  for (let version = 1; version <= maxVersion; version += 1) {
    if (bytes.length > qrCapacity(version, 'L')) continue;
    const level = [...QR_LEVELS]
      .reverse()
      .find((each) => bytes.length <= qrCapacity(version, each))!;
    return drawQr(bytes, version, level);
  }
  return null;
}

/** The dark modules as an SVG path, one unit to a module, the light border counted in. */
export function qrPath(code: QrCode): string {
  let path = '';
  code.rows.forEach((row, y) => {
    for (let x = 0; x < code.size; x += 1) {
      if (!row[x]) continue;
      let end = x;
      while (end < code.size && row[end]) end += 1;
      path += `M${x + QR_QUIET} ${y + QR_QUIET}h${end - x}v1h-${end - x}z`;
      x = end;
    }
  });
  return path;
}
