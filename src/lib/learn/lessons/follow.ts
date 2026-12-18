/**
 * A lesson clip ([ADR 0030](../../../../docs/adr/0030-lesson-videos.md)) is one silent video and,
 * beside it, one sound file per language (the narration with its music). The picture is the same
 * in every language, so only the sound changes when the language does, and a device fetches one
 * video however many languages it plays.
 *
 * One file with an audio track per language would be simpler, but a page cannot choose between a
 * file's audio tracks in every browser: `HTMLMediaElement.audioTracks` is in Safari only, and
 * behind a flag in Chrome, Edge and Firefox. So the sound is a second media element that follows
 * the picture: it starts, stops, jumps and changes speed with it, waits while the picture waits
 * for data, and is pulled back when it drifts more than DRIFT_SECONDS from the picture.
 */

/** The parts of an HTMLMediaElement the follower uses (a fake one in the tests). */
export interface Media {
  currentTime: number;
  readonly paused: boolean;
  playbackRate: number;
  play(): Promise<void> | void;
  pause(): void;
  addEventListener(type: string, listener: () => void): void;
  removeEventListener(type: string, listener: () => void): void;
}

/** The sound beside the picture: an audio element. */
export interface Sound extends Media {
  src: string;
  muted: boolean;
  /** Whether it is still moving to a new moment. */
  readonly seeking: boolean;
}

/** How far the sound may drift from the picture before it is moved back, in seconds. */
export const DRIFT_SECONDS = 0.25;

/** How close counts as already in step when the sound starts or the picture jumps, in seconds. */
const IN_STEP_SECONDS = 0.05;

/** Whether a play() was refused because the page may not start sound by itself. */
const isRefused = (error: unknown): boolean =>
  typeof error === 'object' &&
  error !== null &&
  (error as { name?: unknown }).name === 'NotAllowedError';

/** A play() that some browsers refuse (no press yet) or abandon (a new source): not an error. */
function tryPlay(media: Media): void {
  try {
    void Promise.resolve(media.play()).catch(() => undefined);
  } catch {
    // An older browser's play() throws instead of returning a promise.
  }
}

/** Keeps a sound element in step with a video element, until dispose(). */
export class AudioFollower {
  private readonly listeners: ReadonlyArray<readonly [string, () => void]>;
  private source: string | null = null;
  private stalled = false;
  private readonly onSoundReady = () => {
    this.sound.removeEventListener('loadedmetadata', this.onSoundReady);
    this.align(true);
    this.sound.playbackRate = this.video.playbackRate;
    if (!this.video.paused && !this.stalled) tryPlay(this.sound);
  };

  constructor(
    private readonly video: Media,
    private readonly sound: Sound,
  ) {
    this.listeners = [
      ['play', () => this.start()],
      [
        'playing',
        () => {
          this.stalled = false;
          this.start();
        },
      ],
      ['pause', () => this.sound.pause()],
      [
        'waiting',
        () => {
          // The picture is waiting for data: the sound waits with it.
          this.stalled = true;
          this.sound.pause();
        },
      ],
      ['seeking', () => this.align(true)],
      ['seeked', () => this.align(true)],
      ['ratechange', () => (this.sound.playbackRate = this.video.playbackRate)],
      ['ended', () => this.sound.pause()],
      ['timeupdate', () => this.check()],
    ];
    for (const [type, listener] of this.listeners) video.addEventListener(type, listener);
  }

  /**
   * Plays the picture and the sound, and says whether they play. Call it from the viewer's press
   * itself where it can be: some browsers (iOS Safari) let a page start sound only inside a press.
   * When the browser refuses the sound, the picture is paused too, and this gives `false`: a silent
   * clip is not what the viewer asked for, and the Play button then starts both.
   */
  async play(): Promise<boolean> {
    this.align(true);
    this.sound.playbackRate = this.video.playbackRate;
    let sound: Promise<void> | void;
    try {
      sound = this.sound.play();
    } catch (error) {
      sound = Promise.reject(error);
    }
    tryPlay(this.video);
    try {
      await sound;
      return true;
    } catch (error) {
      if (!isRefused(error)) return true; // abandoned for a new source, which starts by itself
      this.video.pause();
      this.sound.pause();
      return false;
    }
  }

  /** Pauses the picture and the sound. */
  pause(): void {
    this.video.pause();
    this.sound.pause();
  }

  /** Jumps to a moment of the clip; the sound follows. */
  seek(seconds: number): void {
    this.video.currentTime = seconds;
    this.align(true);
  }

  /** Mutes or unmutes the sound (the clip itself has none). */
  setMuted(muted: boolean): void {
    this.sound.muted = muted;
  }

  /** Another language's sound: it goes on from the same moment, playing if the picture is. */
  setSource(src: string): void {
    if (src === this.source) return;
    this.source = src;
    this.sound.pause();
    this.sound.removeEventListener('loadedmetadata', this.onSoundReady);
    this.sound.addEventListener('loadedmetadata', this.onSoundReady);
    this.sound.src = src;
  }

  /** Stops following: the listeners go, and the sound stops. */
  dispose(): void {
    for (const [type, listener] of this.listeners) this.video.removeEventListener(type, listener);
    this.sound.removeEventListener('loadedmetadata', this.onSoundReady);
    this.sound.pause();
  }

  private start(): void {
    if (this.video.paused) return;
    this.align(true);
    this.sound.playbackRate = this.video.playbackRate;
    tryPlay(this.sound);
  }

  /** Moves the sound to the picture's moment, if it is further away than allowed. */
  private align(exact: boolean): void {
    const limit = exact ? IN_STEP_SECONDS : DRIFT_SECONDS;
    if (Math.abs(this.sound.currentTime - this.video.currentTime) > limit)
      this.sound.currentTime = this.video.currentTime;
  }

  private check(): void {
    if (this.video.paused || this.stalled) return;
    // A sound still moving to the last moment is left to get there, so that a slow network does
    // not get one jump after another.
    if (!this.sound.seeking) this.align(false);
    if (this.sound.paused) tryPlay(this.sound);
  }
}
