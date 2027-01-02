import { describe, expect, it } from 'vitest';
import { mp4Parts, type FilmSample, type FilmTrack } from './mp4';

/** A file as its boxes, each with where its content begins and ends. */
interface Box {
  readonly type: string;
  readonly from: number;
  readonly to: number;
}

function boxes(file: Uint8Array, from = 0, to = file.length): Box[] {
  const view = new DataView(file.buffer);
  const found: Box[] = [];
  for (let at = from; at < to;) {
    const size = view.getUint32(at);
    expect(size).toBeGreaterThanOrEqual(8);
    expect(at + size).toBeLessThanOrEqual(to);
    found.push({
      type: String.fromCharCode(...file.subarray(at + 4, at + 8)),
      from: at + 8,
      to: at + size,
    });
    at += size;
  }
  return found;
}

/** The box at the end of a path of boxes that hold nothing but boxes. */
function inside(file: Uint8Array, ...path: readonly string[]): Box {
  let all = boxes(file);
  let box: Box | undefined;
  for (const type of path) {
    box = all.find((each) => each.type === type);
    if (!box) throw new Error(`no ${type}`);
    const holds = ['moov', 'trak', 'mdia', 'minf', 'dinf', 'stbl'].includes(type);
    all = holds ? boxes(file, box.from, box.to) : [];
  }
  return box!;
}

const TRACK: FilmTrack = {
  width: 960,
  height: 720,
  perSecond: 4,
  avcC: Uint8Array.from([1, 66, 192, 31, 255, 225, 0, 1, 103, 1, 0, 1, 104]),
  colours: { primaries: 1, transfer: 1, matrix: 1, fullRange: false },
};

/** Pictures of 1, 2, 3… bytes, each of its own number, every fourth a key. */
const samples = (count: number): FilmSample[] =>
  Array.from({ length: count }, (_, k) => ({
    data: new Uint8Array(k + 1).fill(k + 1),
    key: k % 4 === 0,
  }));

async function fileOf(count: number): Promise<Uint8Array> {
  const parts = mp4Parts(TRACK, samples(count));
  return new Uint8Array(await new Blob(parts).arrayBuffer());
}

const STBL = ['moov', 'trak', 'mdia', 'minf', 'stbl'] as const;
/** The whole numbers a box holds, after its version and flags. */
function numbers(file: Uint8Array, ...path: readonly string[]): number[] {
  const { from, to } = inside(file, ...path);
  const view = new DataView(file.buffer);
  return Array.from({ length: (to - from) / 4 - 1 }, (_, k) => view.getUint32(from + 4 + 4 * k));
}

describe('a film’s file', () => {
  it('has its index before its pictures, so that it starts while it still loads', async () => {
    expect(boxes(await fileOf(10)).map((each) => each.type)).toEqual(['ftyp', 'moov', 'mdat']);
  });

  it('leads to each picture by its place and its size', async () => {
    for (const count of [1, 3, 4, 8, 10]) {
      const file = await fileOf(count);
      const [, , ...sizes] = numbers(file, ...STBL, 'stsz');
      expect(sizes).toEqual(samples(count).map((each) => each.data.length));
      const [chunks, ...places] = numbers(file, ...STBL, 'stco');
      expect(places).toHaveLength(chunks!);
      // How many pictures each chunk holds: a run of them begins at its first chunk's number.
      const [, ...runs] = numbers(file, ...STBL, 'stsc');
      const held = places.map((_, chunk) => {
        let most = 0;
        for (let k = 0; k < runs.length; k += 3) if (runs[k]! <= chunk + 1) most = runs[k + 1]!;
        return most;
      });
      let picture = 0;
      places.forEach((place, chunk) => {
        let at = place;
        for (let k = 0; k < held[chunk]!; k += 1) {
          const size = sizes[picture]!;
          expect([...file.subarray(at, at + size)]).toEqual(Array(size).fill(picture + 1));
          at += size;
          picture += 1;
        }
      });
      expect(picture).toBe(count);
      expect(inside(file, 'mdat').to).toBe(file.length);
    }
  });

  it('says how long it is, and where a player can jump to', async () => {
    const file = await fileOf(10);
    // Ten pictures at four a second: two and a half seconds.
    const [, , scale, long] = numbers(file, 'moov', 'trak', 'mdia', 'mdhd');
    expect(long! / scale!).toBe(2.5);
    expect(numbers(file, ...STBL, 'stts')).toEqual([1, 10, scale! / 4]);
    expect(numbers(file, ...STBL, 'stss')).toEqual([3, 1, 5, 9]);
  });

  it('carries how to read its pictures, and what its colours are', async () => {
    const file = await fileOf(2);
    const { from, to } = inside(file, ...STBL, 'stsd');
    const entry = boxes(file, from + 8, to)[0]!;
    expect(entry.type).toBe('avc1');
    const size = new DataView(file.buffer, entry.from + 24, 4);
    expect([size.getUint16(0), size.getUint16(2)]).toEqual([960, 720]);
    const [avcC, colr] = boxes(file, entry.from + 78, entry.to);
    expect(avcC!.type).toBe('avcC');
    expect([...file.subarray(avcC!.from, avcC!.to)]).toEqual([...TRACK.avcC]);
    expect(String.fromCharCode(...file.subarray(colr!.from, colr!.from + 4))).toBe('nclx');
    expect([...file.subarray(colr!.from + 4, colr!.to)]).toEqual([0, 1, 0, 1, 0, 1, 0]);
  });

  it('carries no date: the times of its making are left empty', async () => {
    const file = await fileOf(2);
    for (const path of [['mvhd'], ['trak', 'tkhd'], ['trak', 'mdia', 'mdhd']]) {
      expect(numbers(file, 'moov', ...path).slice(0, 2)).toEqual([0, 0]);
    }
  });
});
