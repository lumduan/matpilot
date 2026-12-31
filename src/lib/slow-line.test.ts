import { describe, expect, it } from 'vitest';
import { isSlow, lineSpeed, SLOW_KB_S, type CameFile } from './slow-line';

const KB = 1024;
const file = (startTime: number, responseEnd: number, kb: number, cached = false): CameFile => ({
  startTime,
  responseEnd,
  encodedBodySize: kb * KB,
  transferSize: cached ? 0 : kb * KB + 300,
});

describe('the speed of the line a page came over', () => {
  it('counts the time any file was on its way once', () => {
    // Together: 400 KB in 2 s, not in 4.
    expect(lineSpeed([file(0, 2000, 200), file(0, 2000, 200)])).toBe(200);
    expect(lineSpeed([file(0, 1000, 200), file(500, 2000, 200)])).toBe(200);
  });

  it('leaves out the time nothing was asked for, as between two levels', () => {
    expect(lineSpeed([file(0, 1000, 200), file(60_000, 61_000, 200)])).toBe(200);
  });

  it('leaves out small files, which are mostly waiting, and files from the cache', () => {
    const tiny = Array.from({ length: 30 }, (_, i) => file(5000 + i * 300, 5300 + i * 300, 2));
    expect(lineSpeed([file(0, 1000, 400), ...tiny, file(9000, 20_000, 300, true)])).toBe(400);
  });

  it('says nothing when too little came', () => {
    expect(lineSpeed([])).toBeNull();
    expect(lineSpeed([file(0, 5000, 60)])).toBeNull();
    expect(isSlow([file(0, 5000, 60)])).toBe(false);
  });
});

describe('a slow line', () => {
  // The first level's own files, as measured on 2026-12-31 (ADR 0056): 550 KB.
  it('is a phone at 400 kbit/s, and not a home line', () => {
    expect(isSlow([file(600, 13_900, 550)])).toBe(true);
    expect(isSlow([file(200, 900, 550)])).toBe(false);
    expect(isSlow([file(0, 1000, SLOW_KB_S)])).toBe(false);
  });

  it('is what the device says is slow, or asks to spare', () => {
    expect(isSlow([], { effectiveType: '3g' })).toBe(true);
    expect(isSlow([], { effectiveType: '4g', saveData: true })).toBe(true);
    expect(isSlow([], { effectiveType: '4g' })).toBe(false);
    expect(isSlow([], {})).toBe(false);
    // A 4G phone far from its mast: its own files say more.
    expect(isSlow([file(0, 10_000, 550)], { effectiveType: '4g' })).toBe(true);
  });
});
