/**
 * The one video element a lesson clip plays in ([ADR 0030](../../../../docs/adr/0030-lesson-videos.md)
 * D5 as changed on 2026-12-18 ~19:00): it holds one language's file at a time, the clip with its
 * voice in it, so nothing has to be kept in step. The maintainer's iPhone played the earlier
 * separate voice file with dropouts about six times a second (2026-12-18 18:58), which the
 * corrections that kept it in step with a silent picture made; one file has none to make.
 *
 * A change of language puts the other language's file in the same element and goes on from the
 * same moment: at once, inside the press on the language's button, when its address is known then
 * (the host's, where it streams); else the clip pauses where it is and goes on when the file has
 * been found (saved, or fetched whole). It stays one element because iOS lets a page start sound
 * only from a press, and an element once started that way may start again.
 *
 * The element says what it holds in `data-locale` and `data-source`.
 */
import type { ClipLocale } from './lessons';
import { canMoveTo } from './source';

/** The parts of a video element the player uses (a fake in the tests). */
export interface ClipMedia {
  currentTime: number;
  muted: boolean;
  src: string;
  readonly paused: boolean;
  readonly ended: boolean;
  readonly duration: number;
  readonly seekable?: {
    readonly length: number;
    start(index: number): number;
    end(index: number): number;
  };
  readonly dataset: Record<string, string | undefined>;
  play(): Promise<void>;
  pause(): void;
  addEventListener(type: string, listener: () => void): void;
  removeEventListener(type: string, listener: () => void): void;
}

/** A language's file to put in the element: its address, and the blob: address made for it. */
export interface ClipFileUrl {
  readonly url: string;
  /** A blob: address made for this file, given back when the element lets it go; else null. */
  readonly made: string | null;
}

/** Closer than this to the start, a clip simply starts there. */
const AT_START = 0.05;

export class ClipElement {
  #holds: { locale: ClipLocale; source: string; made: string | null } | null = null;
  /** A language asked for by a press, still being found: where to go on, and whether to play. */
  #going: { locale: ClipLocale; at: number; play: boolean } | null = null;
  /** The moment to go to once the new file says its length. */
  #seekTo: number | null = null;
  /** The name of the error of the last play() the browser refused, or null. */
  lastRejected: string | null = null;

  constructor(
    private readonly media: ClipMedia,
    private readonly revoke: (url: string) => void,
  ) {
    media.addEventListener('loadedmetadata', this.#onMetadata);
  }

  /** What the element holds: the language and the source of its file, or null before the first. */
  get holds(): { readonly locale: ClipLocale; readonly source: string } | null {
    return this.#holds && { locale: this.#holds.locale, source: this.#holds.source };
  }

  /** Whether the clip is playing. */
  get playing(): boolean {
    return !this.media.paused && !this.media.ended;
  }

  /**
   * A clip found ready in a language. The first one goes in as the player opens, playing if
   * `start`; later ones go on from where the clip was (or from the moment a press asked for),
   * playing if it was. A clip the element already holds is left as it is; `file` is asked for
   * only when it goes in. True when it went in.
   */
  ready(locale: ClipLocale, source: string, file: () => ClipFileUrl, start: boolean): boolean {
    const now = this.#holds;
    if (now && now.locale === locale && now.source === source) return false;
    const asked = this.#going?.locale === locale ? this.#going : null;
    this.#going = null;
    const at = asked ? asked.at : now ? this.media.currentTime : 0;
    const play = asked ? asked.play : now ? this.playing : start;
    this.#load(locale, source, file(), at, play);
    return true;
  }

  /**
   * Changes the language, from the press on its button: `url` is the other language's file when
   * it is known at once (the host's, where it streams), which goes in now, inside the press, and
   * plays on from the same moment if the clip was playing; else (null) the clip pauses where it is
   * until {@link ready} gives that language's file.
   */
  switchTo(locale: ClipLocale, url: string | null): void {
    if (this.#holds?.locale === locale) return;
    const at = this.media.currentTime;
    const play = this.playing;
    if (url !== null) {
      this.#going = null;
      this.#load(locale, 'stream', { url, made: null }, at, play);
    } else {
      this.#going = { locale, at, play };
      this.media.pause();
    }
  }

  /** Plays, from a press (or as it opens); false when the browser refused. */
  async play(): Promise<boolean> {
    try {
      await this.media.play();
      this.lastRejected = null;
      return true;
    } catch (error) {
      this.lastRejected =
        typeof error === 'object' && error !== null && 'name' in error
          ? String((error as { name: unknown }).name)
          : String(error);
      return false;
    }
  }

  pause(): void {
    this.media.pause();
  }

  /** Moves to a moment, where the browser can. */
  seek(seconds: number): void {
    if (canMoveTo(this.media, seconds)) this.media.currentTime = seconds;
  }

  setMuted(muted: boolean): void {
    this.media.muted = muted;
  }

  /** Stops listening, and gives back the last blob: address. */
  dispose(): void {
    this.media.removeEventListener('loadedmetadata', this.#onMetadata);
    if (this.#holds?.made) this.revoke(this.#holds.made);
    this.#holds = null;
  }

  #load(locale: ClipLocale, source: string, file: ClipFileUrl, at: number, play: boolean): void {
    const before = this.#holds;
    this.#holds = { locale, source, made: file.made };
    this.#seekTo = at > AT_START ? at : null;
    this.media.src = file.url;
    this.media.dataset.locale = locale;
    this.media.dataset.source = source;
    // Called here, still inside a press when a press changed the language.
    if (play) void this.play();
    // The old file's blob: address is given back once the element has let it go.
    if (before?.made) this.revoke(before.made);
  }

  readonly #onMetadata = () => {
    if (this.#seekTo === null) return;
    const at = this.#seekTo;
    this.#seekTo = null;
    const length = this.media.duration;
    this.media.currentTime = Number.isFinite(length) && length > 0 ? Math.min(at, length) : at;
  };
}
