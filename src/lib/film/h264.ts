/**
 * What the browser's encoder gives, made ready for a file (./mp4.ts). It is asked for the plain
 * stream of H.264 (`annexb`: each part after a start code, ITU-T H.264 Annex B), which every browser
 * gives alike; the ready-made form is not the same in all: Firefox 159 leaves out bits of `avcC` that
 * must be set, and strict players stop at that (measured 2027-01-02, ADR 0062). So the two parts
 * that say how to read the pictures are taken out here, and `avcC` is written from them
 * (ISO/IEC 14496-15, 5.3.3.1).
 */
import type { FilmSample } from './mp4';

type Bytes = Uint8Array<ArrayBuffer>;

/** The kinds of part (H.264, table 7-1): a picture's own are 1 to 5. */
const LAST_PICTURE_KIND = 5;
const HOW_TO_READ = 7;
const HOW_TO_READ_PICTURES = 8;
const kindOf = (part: Bytes) => part[0]! & 31;

/** The parts of a piece of the stream, without the start codes (00 00 01, or with one 00 more). */
export function partsOf(data: Bytes): Bytes[] {
  const parts: Bytes[] = [];
  let from = -1;
  const end = (at: number) => {
    // Zeros before a start code belong to it, never to the part (its last byte is never 0).
    let to = at;
    while (to > from && data[to - 1] === 0) to -= 1;
    if (from >= 0 && to > from) parts.push(data.subarray(from, to));
  };
  for (let at = 0; at + 2 < data.length; at += 1) {
    if (data[at] !== 0 || data[at + 1] !== 0 || data[at + 2] !== 1) continue;
    end(at);
    from = at + 3;
    at += 2;
  }
  end(data.length);
  return parts;
}

/** The pictures of a stream as they come, and how to read them. */
export class H264Stream {
  readonly samples: FilmSample[] = [];
  #sps: Bytes | null = null;
  #pps: Bytes | null = null;

  /** One picture of the stream. */
  add(data: Bytes, key: boolean): void {
    const pictures: Bytes[] = [];
    for (const part of partsOf(data)) {
      const kind = kindOf(part);
      if (kind === HOW_TO_READ) this.#sps ??= part;
      else if (kind === HOW_TO_READ_PICTURES) this.#pps ??= part;
      else if (kind >= 1 && kind <= LAST_PICTURE_KIND) pictures.push(part);
    }
    const sample = new Uint8Array(pictures.reduce((sum, part) => sum + 4 + part.length, 0));
    const view = new DataView(sample.buffer);
    let at = 0;
    for (const part of pictures) {
      view.setUint32(at, part.length);
      sample.set(part, at + 4);
      at += 4 + part.length;
    }
    this.samples.push({ data: sample, key });
  }

  /** `null`: the stream never said how to read it. */
  get avcC(): Bytes | null {
    const [sps, pps] = [this.#sps, this.#pps];
    if (!sps || !pps || sps.length < 4) return null;
    return Uint8Array.from([
      1,
      sps[1]!, // the profile, what it keeps to, and the level
      sps[2]!,
      sps[3]!,
      0xff, // lengths of four bytes
      0xe1, // one of the first kind
      sps.length >> 8,
      sps.length & 255,
      ...sps,
      1,
      pps.length >> 8,
      pps.length & 255,
      ...pps,
    ]);
  }
}
