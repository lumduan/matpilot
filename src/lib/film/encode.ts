/**
 * Makes a film's file in the browser (ADR 0062), with the encoder the device has for its own camera
 * (WebCodecs). H.264 in an MP4, because every phone and every app that sends films plays that;
 * nothing is sent and nothing is fetched. MediaRecorder, the older way, is not used: it records only
 * as long as the film lasts, and Firefox and older Chrome write a WebM, which an iPhone does not
 * keep.
 */
import { plainAddress } from '../compat/address';
import { FILM_COLOURS, i420Bytes, toI420 } from './colours';
import { H264Stream } from './h264';
import { mp4Parts } from './mp4';
import { FILM } from './plan';

/**
 * H.264 at its plainest (Constrained Baseline, level 3.1: 960 × 720 at 30 a second is within it).
 * No picture waits for a later one in it, so they come out in the order they go in: in a higher
 * profile Firefox's came in another (measured 2027-01-02).
 */
const CODEC = 'avc1.42e01f';
/** 20 seconds and the end are 7 MB at the most. */
const BITS_A_SECOND = 2_500_000;
/** Every so many seconds a picture that stands by itself: where a player can jump to. */
const KEY_EVERY_S = 2;
/** So many pictures wait for the encoder at the most: each holds a megabyte. */
const WAITING = 3;

const configFor = (perSecond: number): VideoEncoderConfig => ({
  codec: CODEC,
  width: FILM.width,
  height: FILM.height,
  bitrate: BITS_A_SECOND,
  framerate: perSecond,
  avc: { format: 'annexb' },
});

/** Why no film can be made here: the page's address, or the browser. */
export type NoFilm = 'address' | 'browser';

/** `null`: a film can be made. */
export async function whyNoFilm(): Promise<NoFilm | null> {
  if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined') {
    // Browsers keep the encoder from a page at an http:// address (ADR 0057).
    return plainAddress() ? 'address' : 'browser';
  }
  try {
    const { supported } = await VideoEncoder.isConfigSupported(configFor(30));
    return supported ? null : 'browser';
  } catch {
    return 'browser';
  }
}

/** Takes a film's pictures one after another, and gives the file. */
export class FilmEncoder {
  readonly #perSecond: number;
  readonly #stream = new H264Stream();
  readonly #planes = new Uint8Array(i420Bytes(FILM.width, FILM.height));
  readonly #encoder: VideoEncoder;
  #failed: unknown = null;
  #count = 0;

  constructor(perSecond: number) {
    this.#perSecond = perSecond;
    this.#encoder = new VideoEncoder({
      output: (chunk) => {
        const data = new Uint8Array(chunk.byteLength);
        chunk.copyTo(data);
        this.#stream.add(data, chunk.type === 'key');
      },
      error: (error) => {
        this.#failed = error;
      },
    });
    this.#encoder.configure(configFor(perSecond));
  }

  /** One more picture: what is on `pen`'s canvas now, a film's size, or the last one again. */
  async add(pen: CanvasRenderingContext2D | null): Promise<void> {
    const { width, height } = FILM;
    if (pen) toI420(pen.getImageData(0, 0, width, height).data, width, height, this.#planes);
    const second = 1_000_000 / this.#perSecond;
    const frame = new VideoFrame(this.#planes, {
      format: 'I420',
      codedWidth: width,
      codedHeight: height,
      timestamp: Math.round(this.#count * second),
      duration: Math.round(second),
      colorSpace: { primaries: 'bt709', transfer: 'bt709', matrix: 'bt709', fullRange: false },
    });
    this.#check();
    this.#encoder.encode(frame, {
      keyFrame: this.#count % (KEY_EVERY_S * this.#perSecond) === 0,
    });
    frame.close();
    this.#count += 1;
    while (this.#encoder.encodeQueueSize > WAITING && !this.#failed) {
      // Chrome before 106 does not say when one is taken. In a hidden tab a timer alone would crawl.
      await new Promise((resolve) => {
        this.#encoder.addEventListener('dequeue', resolve, { once: true });
        setTimeout(resolve, 20);
      });
    }
  }

  /** The film. Throws when the device gave fewer pictures than it was handed, or none to read. */
  async finish(): Promise<Blob> {
    this.#check();
    await this.#encoder.flush();
    this.#check();
    this.#encoder.close();
    const { avcC, samples } = this.#stream;
    if (!avcC || samples.length !== this.#count || !samples[0]?.key) {
      throw new Error(`The device made ${samples.length} of ${this.#count} pictures.`);
    }
    const track = { ...FILM, perSecond: this.#perSecond, avcC, colours: FILM_COLOURS };
    return new Blob(mp4Parts(track, samples), { type: 'video/mp4' });
  }

  /** Lets the device's encoder go: there are only a few of them. */
  close(): void {
    if (this.#encoder.state !== 'closed') this.#encoder.close();
  }

  #check(): void {
    if (this.#failed) throw this.#failed;
  }
}
