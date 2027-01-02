import { describe, expect, it } from 'vitest';
import { H264Stream, partsOf } from './h264';

const SPS = [0x67, 66, 192, 31, 9];
const PPS = [0x68, 5, 6];
const KEY = [0x65, 1, 0, 0, 3, 7];
const NEXT = [0x41, 8];
const SEI = [0x06, 1, 2];
const START = [0, 0, 0, 1];
const SHORT_START = [0, 0, 1];

describe('partsOf', () => {
  it('finds the parts after long and short start codes', () => {
    const data = Uint8Array.from([...START, ...SPS, ...SHORT_START, ...PPS, ...START, ...KEY]);
    expect(partsOf(data).map((part) => [...part])).toEqual([SPS, PPS, KEY]);
  });

  it('leaves the zeros inside a part, and finds nothing in nothing', () => {
    expect(partsOf(Uint8Array.from([...SHORT_START, ...KEY])).map((part) => [...part])).toEqual([
      KEY,
    ]);
    expect(partsOf(new Uint8Array(0))).toEqual([]);
    expect(partsOf(Uint8Array.from([1, 2, 3]))).toEqual([]);
  });
});

describe('H264Stream', () => {
  it('keeps the pictures, each part with its length before it, and how to read them apart', () => {
    const stream = new H264Stream();
    // A picture in two slices, as Chrome's encoder makes them on a computer of several cores.
    stream.add(
      Uint8Array.from([SPS, PPS, SEI, KEY, KEY].flatMap((part) => [...START, ...part])),
      true,
    );
    stream.add(Uint8Array.from([...START, ...NEXT]), false);
    expect(stream.samples.map(({ key, data }) => [key, [...data]])).toEqual([
      [true, [0, 0, 0, 6, ...KEY, 0, 0, 0, 6, ...KEY]],
      [false, [0, 0, 0, 2, ...NEXT]],
    ]);
    expect([...stream.avcC!]).toEqual([
      1,
      66,
      192,
      31,
      0xff,
      0xe1,
      0,
      SPS.length,
      ...SPS,
      1,
      0,
      PPS.length,
      ...PPS,
    ]);
  });

  it('has no way to read a stream that never said how', () => {
    const stream = new H264Stream();
    stream.add(Uint8Array.from([...START, ...KEY]), true);
    expect(stream.avcC).toBeNull();
  });
});
