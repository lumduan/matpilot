import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  QR_LEVELS,
  QR_MASKS,
  QR_MAX_VERSION,
  QR_QUIET,
  alignmentCentres,
  dataOrder,
  drawQr,
  errorCodewords,
  formatBits,
  qrBlocks,
  qrCapacity,
  qrCode,
  qrPath,
  versionBits,
  type QrCode,
  type QrLevel,
} from './qr';

const hex = (text: string) => Uint8Array.from(text.split(' '), (byte) => parseInt(byte, 16));
const seen = (code: QrCode) =>
  code.rows.map((row) => Array.from(row, (value) => (value ? '#' : '.')).join(''));

/**
 * How many bytes each version holds in byte mode (ISO/IEC 18004, Table 7). The encoder works
 * these out from its own tables of blocks and error codewords, so a slip in either shows here.
 */
const CAPACITY: Readonly<Record<QrLevel, readonly number[]>> = {
  L: [
    17, 32, 53, 78, 106, 134, 154, 192, 230, 271, 321, 367, 425, 458, 520, 586, 644, 718, 792, 858,
    929, 1003, 1091, 1171, 1273, 1367, 1465, 1528, 1628, 1732, 1840, 1952, 2068, 2188, 2303, 2431,
    2563, 2699, 2809, 2953,
  ],
  M: [
    14, 26, 42, 62, 84, 106, 122, 152, 180, 213, 251, 287, 331, 362, 412, 450, 504, 560, 624, 666,
    711, 779, 857, 911, 997, 1059, 1125, 1190, 1264, 1370, 1452, 1538, 1628, 1722, 1809, 1911, 1989,
    2099, 2213, 2331,
  ],
  Q: [
    11, 20, 32, 46, 60, 74, 86, 108, 130, 151, 177, 203, 241, 258, 292, 322, 364, 394, 442, 482,
    509, 565, 611, 661, 715, 751, 805, 868, 908, 982, 1030, 1112, 1168, 1228, 1283, 1351, 1423,
    1499, 1579, 1663,
  ],
  H: [
    7, 14, 24, 34, 44, 58, 64, 84, 98, 119, 137, 155, 177, 194, 220, 250, 280, 310, 338, 382, 403,
    439, 461, 511, 535, 593, 625, 658, 698, 742, 790, 842, 898, 958, 983, 1051, 1093, 1139, 1219,
    1273,
  ],
};

const LINK = 'https://matpilot.org/blocks#share=1.';
/** A text of exactly this many bytes, with every character a link's packed program may have. */
const text = (length: number) => {
  const marks = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  let out = LINK;
  for (let i = 0, value = length; out.length < length; i += 1) {
    value = (value * 1103515245 + 12345 + i) % 2147483648;
    out += marks[Math.floor(value / 65536) % 64];
  }
  return out.slice(0, length);
};

/**
 * A small reader, for the tests only: from the modules alone back to the text, by the standard's
 * decoding steps. It works out for itself which modules hold data (from the version), takes the
 * level and mask from the format's bits, and checks every block's error codewords.
 */
function read(rows: readonly Uint8Array[]): { text: string; level: QrLevel; mask: number } {
  const size = rows.length;
  const version = (size - 17) / 4;
  const at = (row: number, column: number) => rows[row]![column]!;
  // The format, from beside the finder patterns at the top right and bottom left.
  let format = 0;
  for (let i = 0; i < 15; i += 1) {
    format |= (i < 8 ? at(8, size - 1 - i) : at(size - 15 + i, 8)) << i;
  }
  let same = 0;
  for (let i = 0; i < 15; i += 1) {
    const near = i < 6 ? at(i, 8) : i < 8 ? at(i + 1, 8) : i === 8 ? at(8, 7) : at(8, 14 - i);
    same |= near << i;
  }
  expect(same).toBe(format);
  expect(at(size - 8, 8)).toBe(1);
  const found = QR_LEVELS.flatMap((level) => QR_MASKS.map((_, mask) => ({ level, mask }))).find(
    ({ level, mask }) => formatBits(level, mask) === format,
  );
  if (!found) throw new Error('The format cannot be read.');
  const { level, mask } = found;
  if (version >= 7) {
    let bits = 0;
    for (let i = 0; i < 18; i += 1) {
      const far = size - 11 + (i % 3);
      const near = Math.floor(i / 3);
      expect(at(near, far)).toBe(at(far, near));
      bits |= at(near, far) << i;
    }
    expect(bits >> 12).toBe(version);
    expect(bits).toBe(versionBits(version));
  }
  const centres = alignmentCentres(version);
  const last = size - 7;
  const isFixed = (row: number, column: number) => {
    if (row === 6 || column === 6) return true;
    if (row < 9 && (column < 9 || column >= size - 8)) return true;
    if (row >= size - 8 && column < 9) return true;
    if (version >= 7 && row < 6 && column >= size - 11) return true;
    if (version >= 7 && column < 6 && row >= size - 11) return true;
    return centres.some((r) =>
      centres.some(
        (c) =>
          !((r === 6 && (c === 6 || c === last)) || (r === last && c === 6)) &&
          Math.abs(r - row) <= 2 &&
          Math.abs(c - column) <= 2,
      ),
    );
  };
  const bits = dataOrder(size, isFixed).map(
    ([row, column]) => at(row, column) ^ (QR_MASKS[mask]!(row, column) ? 1 : 0),
  );
  const words = Array.from({ length: bits.length >> 3 }, (_, i) =>
    bits.slice(i * 8, i * 8 + 8).reduce((sum, value) => sum * 2 + value, 0),
  );
  // The blocks again: every data codeword in turn, then every error codeword in turn.
  const { blocks, errorsEach } = qrBlocks(version, level);
  const data = words.length - blocks * errorsEach;
  const short = Math.floor(data / blocks);
  const longFrom = blocks - (data % blocks);
  const parts = Array.from({ length: blocks }, () => [] as number[]);
  let next = 0;
  for (let i = 0; i <= short; i += 1) {
    for (let b = 0; b < blocks; b += 1) {
      if (i < short || b >= longFrom) parts[b]!.push(words[next++]!);
    }
  }
  const checks = Array.from({ length: blocks }, () => [] as number[]);
  for (let i = 0; i < errorsEach; i += 1) {
    for (let b = 0; b < blocks; b += 1) checks[b]!.push(words[next++]!);
  }
  expect(next).toBe(words.length);
  parts.forEach((part, b) => {
    expect(Array.from(errorCodewords(Uint8Array.from(part), errorsEach))).toEqual(checks[b]);
  });
  const stream = parts.flat().flatMap((byte) => [...byte.toString(2).padStart(8, '0')].map(Number));
  let place = 0;
  const take = (length: number) => {
    let value = 0;
    for (let i = 0; i < length; i += 1) value = value * 2 + stream[place++]!;
    return value;
  };
  expect(take(4)).toBe(0b0100);
  const length = take(version < 10 ? 8 : 16);
  const bytes = Uint8Array.from({ length }, () => take(8));
  return { text: new TextDecoder().decode(bytes), level, mask };
}

describe('the standard’s worked examples', () => {
  it('error codewords: “01234567” at 1-M (ISO/IEC 18004, Annex I)', () => {
    const data = hex('10 20 0C 56 61 80 EC 11 EC 11 EC 11 EC 11 EC 11');
    expect(errorCodewords(data, 10)).toEqual(hex('A5 24 D4 C1 ED 36 C7 87 2C 55'));
  });

  it('format bits: level M with mask 5 (Annex C)', () => {
    expect(formatBits('M', 0b101).toString(2).padStart(15, '0')).toBe('100000011001110');
  });

  it('version bits: version 7 (Annex D)', () => {
    expect(versionBits(7).toString(2).padStart(18, '0')).toBe('000111110010010100');
  });

  it('alignment patterns (Annex E)', () => {
    expect(alignmentCentres(1)).toEqual([]);
    expect(alignmentCentres(2)).toEqual([6, 18]);
    expect(alignmentCentres(7)).toEqual([6, 22, 38]);
    expect(alignmentCentres(14)).toEqual([6, 26, 46, 66]);
    expect(alignmentCentres(22)).toEqual([6, 26, 50, 74, 98]);
    expect(alignmentCentres(25)).toEqual([6, 32, 58, 84, 110]);
    expect(alignmentCentres(32)).toEqual([6, 34, 60, 86, 112, 138]);
    expect(alignmentCentres(36)).toEqual([6, 24, 50, 76, 102, 128, 154]);
    expect(alignmentCentres(40)).toEqual([6, 30, 58, 86, 114, 142, 170]);
  });

  it('how much each version holds (Table 7)', () => {
    for (const level of QR_LEVELS) {
      const ours = Array.from({ length: QR_MAX_VERSION }, (_, i) => qrCapacity(i + 1, level));
      expect(ours, level).toEqual(CAPACITY[level]);
    }
  });
});

describe('a code read back', () => {
  /**
   * The digest is of the 160 codes as an outside reader read them all, each with its right text,
   * on 2026-12-26: jsQR 1.4.0, run once and not part of the repository. (Its own table has a slip
   * at version 23, 74 for the standard's 78, corrected for that run; as it comes it reads 159.) A
   * change of the digest is a change of the codes: have an outside reader read them again.
   */
  it('every version at every level, full', () => {
    const digest = createHash('sha256');
    for (let version = 1; version <= QR_MAX_VERSION; version += 1) {
      for (const level of QR_LEVELS) {
        const wanted = text(qrCapacity(version, level));
        const code = drawQr(new TextEncoder().encode(wanted), version, level);
        for (const row of code.rows) digest.update(row);
        expect(code.size).toBe(17 + 4 * version);
        const { mask } = code;
        expect(read(code.rows), `${version}-${level}`).toEqual({ text: wanted, level, mask });
      }
    }
    expect(digest.digest('hex')).toBe(
      'e983b928dd6ddf846c8d4f4e5d8b253d77b5c2fafe6a8a188956f8d6b4518abd',
    );
  });

  it('a short text in a big code, padded', () => {
    for (const version of [1, 9, 10, 26, 40]) {
      const code = drawQr(new TextEncoder().encode('A'), version, 'M');
      expect(read(code.rows).text).toBe('A');
    }
  });

  it('letters outside ASCII, as UTF-8', () => {
    expect(read(qrCode('หุ่นยนต์ → 1 µm')!.rows).text).toBe('หุ่นยนต์ → 1 µm');
  });

  it('refuses a text that does not fit', () => {
    expect(() => drawQr(new Uint8Array(18), 1, 'L')).toThrow(RangeError);
  });
});

describe('the code chosen for a text', () => {
  it('is the smallest that holds it, at the highest level that still fits', () => {
    expect(qrCode(text(17))).toMatchObject({ version: 1, level: 'L' });
    expect(qrCode(text(7))).toMatchObject({ version: 1, level: 'H' });
    expect(qrCode(text(18))).toMatchObject({ version: 2, level: 'Q' });
    expect(qrCode(text(500))).toMatchObject({ version: 15, level: 'L' });
  });

  it('is null when it would need a bigger one than asked for', () => {
    expect(qrCode(text(1273), 25)).toMatchObject({ version: 25, level: 'L' });
    expect(qrCode(text(1274), 25)).toBeNull();
    expect(qrCode(text(2953))).toMatchObject({ version: 40, level: 'L' });
    expect(qrCode(text(2954))).toBeNull();
  });
});

describe('the picture', () => {
  it('has the finder patterns of the standard, and the light border round it', () => {
    const code = qrCode('A')!;
    const finder = ['#######', '#.....#', '#.###.#', '#.###.#', '#.###.#', '#.....#', '#######'];
    const rows = seen(code);
    expect(rows.slice(0, 7).map((row) => row.slice(0, 7))).toEqual(finder);
    expect(rows.slice(0, 7).map((row) => row.slice(-7))).toEqual(finder);
    expect(rows.slice(-7).map((row) => row.slice(0, 7))).toEqual(finder);
    expect(qrPath(code).startsWith(`M${QR_QUIET} ${QR_QUIET}h7v1h-7z`)).toBe(true);
  });

  it('draws every dark module once, and no other', () => {
    const code = qrCode(text(300))!;
    const drawn = code.rows.map(() => new Uint8Array(code.size));
    for (const [, x, y, wide] of qrPath(code).matchAll(/M(\d+) (\d+)h(\d+)v1h-\3z/g)) {
      for (let i = 0; i < Number(wide); i += 1) {
        drawn[Number(y) - QR_QUIET]![Number(x) - QR_QUIET + i]! += 1;
      }
    }
    expect(drawn).toEqual(code.rows);
  });
});
