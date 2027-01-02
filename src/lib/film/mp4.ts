/**
 * A film as an MP4 file (ADR 0062): the boxes round the pictures the browser's own encoder made
 * (./encode.ts). One H.264 track, no sound, every picture shown as long as the next, each in the
 * order it was made, and the index before the pictures, so that a film starts while it still loads.
 * It is the plainest MP4 there is, which every phone plays. No dependency does this here: a muxer
 * for all kinds of files is many times this size.
 *
 * The boxes are those of ISO/IEC 14496-12 (the file), 14496-14 (the brand mp42) and 14496-15 (`avc1`, `avcC`);
 * `mp4.test.ts` reads a file back box by box. No time is written in it: a film carries no date.
 */

/** The colours' meaning, as numbers of ITU-T H.273 (the `colr` box). */
export interface FilmColours {
  readonly primaries: number;
  readonly transfer: number;
  readonly matrix: number;
  readonly fullRange: boolean;
}

export interface FilmTrack {
  readonly width: number;
  readonly height: number;
  /** Pictures a second, a whole number. */
  readonly perSecond: number;
  /** What the encoder says of the stream, `avcC` (`VideoDecoderConfig.description`). */
  readonly avcC: Uint8Array<ArrayBuffer>;
  readonly colours: FilmColours | null;
}

/** One picture as the encoder gave it, its parts with their lengths before them (`avc` format). */
export interface FilmSample {
  readonly data: Uint8Array<ArrayBuffer>;
  /** It can be shown without the pictures before it. */
  readonly key: boolean;
}

type Bytes = Uint8Array<ArrayBuffer>;
/** A number with how many bytes it takes. */
const u8 = (...values: readonly number[]): Bytes => Uint8Array.from(values);
const u16 = (...values: readonly number[]): Bytes =>
  Uint8Array.from(values.flatMap((v) => [(v >>> 8) & 255, v & 255]));
const u32 = (...values: readonly number[]): Bytes =>
  Uint8Array.from(
    values.flatMap((v) => [(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255]),
  );
const letters = (text: string): Bytes => Uint8Array.from(text, (c) => c.charCodeAt(0));

function join(parts: readonly Bytes[]): Bytes {
  const all = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let at = 0;
  for (const part of parts) {
    all.set(part, at);
    at += part.length;
  }
  return all;
}

const box = (type: string, ...parts: readonly Bytes[]): Bytes => {
  const body = join(parts);
  return join([u32(body.length + 8), letters(type), body]);
};
/** A box that begins with its version and flags. */
const fullBox = (type: string, flags: number, ...parts: readonly Bytes[]): Bytes =>
  box(type, u32(flags), ...parts);

/** No turn and no scaling: the matrix of a film shown as it is. */
const AS_IT_IS = u32(0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000);
/** Ticks for one picture: a second is `perSecond` times as many. */
const TICKS = 1000;

function sampleEntry({ width, height, avcC, colours }: FilmTrack): Bytes {
  return box(
    'avc1',
    u8(0, 0, 0, 0, 0, 0),
    u16(1), // which data reference: the one below
    u32(0, 0, 0, 0),
    u16(width, height),
    u32(0x480000, 0x480000, 0), // 72 dots an inch, as everybody writes
    u16(1),
    new Uint8Array(32), // the encoder's name: none
    u16(24, 0xffff),
    box('avcC', avcC),
    ...(colours
      ? [
          box(
            'colr',
            letters('nclx'),
            u16(colours.primaries, colours.transfer, colours.matrix),
            u8(colours.fullRange ? 0x80 : 0),
          ),
        ]
      : []),
  );
}

/** The index: what the film is, and where each picture lies, `offset` bytes into the file. */
function index(track: FilmTrack, samples: readonly FilmSample[], offset: number): Bytes {
  const { width, height, perSecond } = track;
  const scale = perSecond * TICKS;
  const long = samples.length * TICKS;
  // The pictures of one second lie together, which is how players fetch them.
  const chunks: number[] = [];
  let at = offset;
  samples.forEach((sample, k) => {
    if (k % perSecond === 0) chunks.push(at);
    at += sample.data.length;
  });
  const rest = samples.length % perSecond;
  const runs =
    rest === 0 || chunks.length === 1
      ? [[1, rest || perSecond]]
      : [
          [1, perSecond],
          [chunks.length, rest],
        ];
  const keys = samples.flatMap((sample, k) => (sample.key ? [k + 1] : []));
  return box(
    'moov',
    fullBox(
      'mvhd',
      0,
      u32(0, 0, scale, long, 0x10000),
      u16(0x100, 0),
      u32(0, 0),
      AS_IT_IS,
      u32(0, 0, 0, 0, 0, 0, 2),
    ),
    box(
      'trak',
      fullBox(
        'tkhd',
        3, // shown, and part of the film
        u32(0, 0, 1, 0, long, 0, 0),
        u16(0, 0, 0, 0),
        AS_IT_IS,
        u32(width * 0x10000, height * 0x10000),
      ),
      box(
        'mdia',
        fullBox('mdhd', 0, u32(0, 0, scale, long), u16(0x55c4, 0)), // language: none said
        fullBox('hdlr', 0, u32(0), letters('vide'), u32(0, 0, 0), letters('VideoHandler\0')),
        box(
          'minf',
          fullBox('vmhd', 1, u16(0, 0, 0, 0)),
          box('dinf', fullBox('dref', 0, u32(1), fullBox('url ', 1))), // in this same file
          box(
            'stbl',
            fullBox('stsd', 0, u32(1), sampleEntry(track)),
            fullBox('stts', 0, u32(1, samples.length, TICKS)),
            fullBox('stss', 0, u32(keys.length, ...keys)),
            fullBox(
              'stsc',
              0,
              u32(runs.length, ...runs.flatMap(([first, count]) => [first!, count!, 1])),
            ),
            fullBox(
              'stsz',
              0,
              u32(0, samples.length, ...samples.map((sample) => sample.data.length)),
            ),
            fullBox('stco', 0, u32(chunks.length, ...chunks)),
          ),
        ),
      ),
    ),
  );
}

/** The file's parts in order, as a Blob takes them: the pictures are not copied again. */
export function mp4Parts(track: FilmTrack, samples: readonly FilmSample[]): Bytes[] {
  const brand = box('ftyp', letters('isom'), u32(0x200), letters('isomiso2avc1mp41'));
  const pictures = samples.reduce((sum, sample) => sum + sample.data.length, 0);
  // The index is as long whatever the places in it are.
  const head = brand.length + index(track, samples, 0).length;
  return [
    brand,
    index(track, samples, head + 8),
    u32(pictures + 8),
    letters('mdat'),
    ...samples.map((sample) => sample.data),
  ];
}
