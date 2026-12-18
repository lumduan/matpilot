/**
 * A lesson clip ([ADR 0030](../../../../docs/adr/0030-lesson-videos.md)) is one silent video and,
 * beside it, one sound file per language (the narration with its music). The picture is the same
 * in every language, so a device fetches one video whatever the language.
 *
 * One file with an audio track per language would be simpler, but a page cannot choose between a
 * file's audio tracks in every browser: `HTMLMediaElement.audioTracks` is in Safari only, and
 * behind a flag in Chrome, Edge and Firefox. So each language's sound is an element of its own
 * that follows the picture: it starts, stops, jumps and changes speed with it, and waits while the
 * picture waits for data. **Every language's sound plays, and all but the one heard are muted**, so
 * a change of language is a change of which one is muted: instant, and in step, with no jump.
 *
 * A jump needs the host to answer range requests. Where it does not (Cloudflare Pages' own
 * `*.pages.dev` addresses, seen 2026-12-18), the browser can move a clip only to its start
 * (`seekable` is [0, 0]), so the follower never asks a sound to jump where it cannot: it keeps it
 * in step by its speed instead, a few per cent faster or slower until it has caught up.
 */

/** The parts of an HTMLMediaElement the follower uses (a fake one in the tests). */
export interface Media {
  currentTime: number;
  readonly paused: boolean;
  playbackRate: number;
  /** Where the browser can move it to; a fake without it can go anywhere. */
  readonly seekable?: {
    readonly length: number;
    start(index: number): number;
    end(index: number): number;
  };
  play(): Promise<void> | void;
  pause(): void;
  addEventListener(type: string, listener: () => void): void;
  removeEventListener(type: string, listener: () => void): void;
}

/** A sound beside the picture: an audio element. */
export interface Sound extends Media {
  muted: boolean;
  /** Whether it is still moving to a new moment. */
  readonly seeking: boolean;
}

/** How far a sound may drift from the picture before it jumps back, where it can, in seconds. */
export const DRIFT_SECONDS = 0.25;

/** Closer than this counts as in step, in seconds. */
const IN_STEP_SECONDS = 0.05;

/** How much faster or slower a sound may play to catch the picture up, as a fraction. */
export const CATCH_UP = 0.1;

/** Whether a play() was refused because the page may not start sound by itself. */
const isRefused = (error: unknown): boolean =>
  typeof error === 'object' &&
  error !== null &&
  (error as { name?: unknown }).name === 'NotAllowedError';

/** A play() that some browsers refuse (no press yet) or abandon: not an error. */
function tryPlay(media: Media): void {
  try {
    void Promise.resolve(media.play()).catch(() => undefined);
  } catch {
    // An older browser's play() throws instead of returning a promise.
  }
}

/** Whether the browser can move a media element to this moment (the host answers ranges). */
export function canMoveTo(media: Media, seconds: number): boolean {
  const ranges = media.seekable;
  if (!ranges) return true;
  for (let index = 0; index < ranges.length; index++) {
    if (seconds >= ranges.start(index) - 0.01 && seconds <= ranges.end(index) + 0.01) return true;
  }
  return false;
}

/**
 * Keeps the sounds, one per language, in step with a video element, until dispose(). `heard` is
 * the language heard; the others play muted beside it.
 */
export class AudioFollower {
  private readonly listeners: ReadonlyArray<readonly [string, () => void]>;
  /**
   * Whether the picture is really moving: from its 'playing' to its pause, its wait for data, its
   * end or an error. The sounds play only then: a voice never plays without its picture (the
   * maintainer saw that on an iPhone, 2026-12-18, when the picture could not load).
   */
  private moving = false;
  private muted = false;

  constructor(
    private readonly video: Media,
    private readonly sounds: ReadonlyMap<string, Sound>,
    private heard: string,
  ) {
    const halt = () => {
      // The picture stopped, waits for data, ended or failed: the sounds wait with it.
      this.moving = false;
      this.each((sound) => sound.pause());
    };
    this.listeners = [
      [
        'playing',
        () => {
          this.moving = true;
          this.start();
        },
      ],
      ['pause', halt],
      ['waiting', halt],
      ['ended', halt],
      ['error', halt],
      ['emptied', halt],
      ['seeking', () => this.each((sound) => this.align(sound, true))],
      ['seeked', () => this.each((sound) => this.align(sound, true))],
      ['ratechange', () => this.each((sound) => (sound.playbackRate = this.video.playbackRate))],
      ['timeupdate', () => this.check()],
    ];
    for (const [type, listener] of this.listeners) video.addEventListener(type, listener);
    this.mute();
  }

  /**
   * Plays the picture and the sounds, and says whether they play. Call it from the viewer's press
   * itself where it can be: some browsers (iOS Safari) let a page start sound only inside a press.
   * When the browser refuses the sound heard, everything is paused, and this gives `false`: a
   * silent clip is not what the viewer asked for, and the Play button then starts it all. The
   * sound heard is started here, inside the press, then waits for the picture's 'playing'.
   */
  async play(): Promise<boolean> {
    this.each((sound) => {
      this.align(sound, true);
      sound.playbackRate = this.video.playbackRate;
    });
    const heard = this.sounds.get(this.heard);
    let started: Promise<void> | void = undefined;
    try {
      started = heard?.play();
    } catch (error) {
      started = Promise.reject(error);
    }
    // Every other voice is started inside the press too: iOS lets a page start an element's sound,
    // or unmute it later, only once that element was started by a press.
    this.each((sound) => sound !== heard && tryPlay(sound));
    tryPlay(this.video);
    try {
      await started;
    } catch (error) {
      if (isRefused(error)) {
        this.pause();
        return false;
      }
      // Abandoned: started again by the picture's 'playing'.
    }
    // Until the picture moves, no voice: 'playing' starts them all.
    if (!this.moving) this.each((sound) => sound.pause());
    return true;
  }

  /** Pauses the picture and the sounds. */
  pause(): void {
    this.video.pause();
    this.each((sound) => sound.pause());
  }

  /** Jumps to a moment of the clip; the sounds follow. */
  seek(seconds: number): void {
    this.video.currentTime = seconds;
    this.each((sound) => this.align(sound, true));
  }

  /** Mutes or unmutes the sound heard (the clip itself has none). */
  setMuted(muted: boolean): void {
    this.muted = muted;
    this.mute();
  }

  /**
   * Another language heard: it is already playing in step, so only which one is muted changes.
   * Call it from the press on a language button where it can be: iOS lets a page unmute only there.
   */
  setHeard(heard: string): void {
    if (heard === this.heard || !this.sounds.has(heard)) return;
    this.heard = heard;
    this.mute();
    const sound = this.sounds.get(heard);
    if (sound && this.moving && sound.paused) {
      this.align(sound, true);
      tryPlay(sound);
    }
  }

  /** Stops following: the listeners go, and the sounds stop. */
  dispose(): void {
    for (const [type, listener] of this.listeners) this.video.removeEventListener(type, listener);
    this.each((sound) => sound.pause());
  }

  private each(act: (sound: Sound) => unknown): void {
    for (const sound of this.sounds.values()) act(sound);
  }

  private mute(): void {
    for (const [language, sound] of this.sounds)
      sound.muted = this.muted || language !== this.heard;
  }

  private start(): void {
    if (!this.moving) return;
    this.each((sound) => {
      this.align(sound, true);
      if (sound.paused) tryPlay(sound);
    });
  }

  /**
   * Puts a sound at the picture's moment, if it is further away than allowed and the browser can
   * move it there; it plays at the picture's speed.
   */
  private align(sound: Sound, exact: boolean): void {
    const target = this.video.currentTime;
    const limit = exact ? IN_STEP_SECONDS : DRIFT_SECONDS;
    if (Math.abs(sound.currentTime - target) > limit && canMoveTo(sound, target)) {
      sound.currentTime = target;
    }
    sound.playbackRate = this.video.playbackRate;
  }

  /** While it plays: a sound far off jumps back where it can; one a little off, or one that cannot
   * jump, catches up by its speed. */
  private check(): void {
    if (!this.moving) return;
    this.each((sound) => {
      // A sound still moving to the last moment is left to get there, so that a slow network
      // does not get one jump after another.
      if (sound.seeking) return;
      const drift = sound.currentTime - this.video.currentTime;
      if (Math.abs(drift) > DRIFT_SECONDS && canMoveTo(sound, this.video.currentTime)) {
        this.align(sound, false);
      } else if (Math.abs(drift) > IN_STEP_SECONDS) {
        // Ahead: a little slower; behind: a little faster, at most CATCH_UP either way.
        const change = Math.max(-CATCH_UP, Math.min(CATCH_UP, -drift / 2));
        sound.playbackRate = this.video.playbackRate * (1 + change);
      } else {
        sound.playbackRate = this.video.playbackRate;
      }
      if (sound.paused) tryPlay(sound);
    });
  }
}
