/**
 * Model files crafted to use up the page (a security review, 2026-12-04): a few lines whose parts
 * place each other many times over, and a line that made the reader's pattern slow. Each must be
 * read quickly, or refused with words.
 */
import { describe, expect, it } from 'vitest';
import { MAX_HOLE_LINES, connectionReader, filesFromPacked } from './connections';
import { fileLineName, ldrawLines, readLdraw } from './model';

const PLACE = (name: string) => `1 16 0 0 0 1 0 0 0 1 0 0 0 1 ${name}`;

describe('a model whose parts place each other', () => {
  it('reads a part that places itself once, leaving the loop out', () => {
    const text = ['0 FILE main.ldr', PLACE('p.dat'), '0 FILE p.dat', '2 24 0 0 0 1 1 1']
      .concat(Array.from({ length: 3 }, () => PLACE('p.dat')))
      .join('\n');
    const read = readLdraw(text, 'x.mpd');
    expect(read.ok).toBe(true);
    if (read.ok) expect(read.model.parts[0]?.ownPoints).toHaveLength(6);
  });

  it('is refused, quickly, when its parts come to millions of points', () => {
    // 16 parts, each placing the next 4 times: 4^15 placements of the last one's line.
    const lines = ['0 FILE main.ldr', PLACE('p0.dat')];
    for (let i = 0; i < 16; i += 1) {
      lines.push(`0 FILE p${i}.dat`, '2 24 0 0 0 1 1 1');
      if (i < 15) for (let k = 0; k < 4; k += 1) lines.push(PLACE(`p${i + 1}.dat`));
    }
    const start = performance.now();
    const read = readLdraw(lines.join('\n'), 'x.mpd');
    expect(performance.now() - start).toBeLessThan(5000);
    expect(read).toMatchObject({ ok: false });
    if (!read.ok) expect(read.message).toMatch(/too many times over/);
  });

  it("has its holes read without end never: a part's subfiles that place each other", () => {
    const packed = ['0 FILE p.dat', ...Array.from({ length: 10 }, () => PLACE('q.dat'))]
      .concat(['0 FILE q.dat', ...Array.from({ length: 10 }, () => PLACE('q.dat'))])
      .join('\n');
    const start = performance.now();
    expect(connectionReader(filesFromPacked(packed)).holes('p')).toEqual([]);
    expect(performance.now() - start).toBeLessThan(5000);
  });

  it('gives up on the holes of a part past the line limit', () => {
    // Distinct subfiles, each placing the next 10 times: 10^6 lines, past the limit.
    const lines = [];
    for (let i = 0; i < 7; i += 1) {
      lines.push(`0 FILE s${i}.dat`);
      if (i < 6) for (let k = 0; k < 10; k += 1) lines.push(PLACE(`s${i + 1}.dat`));
      else lines.push('2 24 0 0 0 1 1 1');
    }
    expect(10 ** 6).toBeGreaterThan(MAX_HOLE_LINES);
    const start = performance.now();
    expect(connectionReader(filesFromPacked(lines.join('\n'))).holes('s0')).toBeNull();
    expect(performance.now() - start).toBeLessThan(5000);
  });
});

describe('a 0 FILE line', () => {
  it('is read quickly when it holds a long run of spaces', () => {
    const text = `0 FILE${' '.repeat(200_000)}x y\n${PLACE('3001.dat')}\n`;
    const start = performance.now();
    readLdraw(text, 'x.ldr');
    expect(performance.now() - start).toBeLessThan(1000);
  });

  it('names its file, and lines end at \\r\\n, \\n or a lone \\r', () => {
    expect(fileLineName('0 FILE  main part.ldr ')).toBe('main part.ldr');
    expect(fileLineName('0 FILE')).toBeNull();
    expect(fileLineName('0 NOFILE')).toBeNull();
    expect(ldrawLines('a\r\nb\rc\nd')).toEqual(['a', 'b', 'c', 'd']);
  });
});
