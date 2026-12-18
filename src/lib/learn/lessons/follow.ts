/**
 * A lesson clip ([ADR 0030](../../../../docs/adr/0030-lesson-videos.md)) is one silent video and,
 * beside it, one sound file per language (the narration with its music). The picture is the same
 * in every language, so a device fetches one video whatever the language.
 *
 * One file with an audio track per language would be simpler, but a page cannot choose between a
 * file's audio tracks in every browser: `HTMLMediaElement.audioTracks` is in Safari only, and
 * behind a flag in Chrome, Edge and Firefox. So each language's sound is an element of its own
 * that follows the picture: it starts, stops, jumps and changes speed with it, and waits while the
 * picture waits for data.
 *
 * **One voice plays at a time** (changed 2026-12-18 after an iPhone, D5): only the language heard
 * plays; the others wait, paused and muted. iOS lets a page start an element's sound only inside a
 * press, and does not like several elements playing at once, so a change of language, inside the
 * press on its button, pauses the old voice, puts the new one at the picture's moment and plays it.
 * Every host the player uses lets a voice jump (a saved or whole clip is in memory; a streamed one
 * comes from a host that answers range requests, D10). Where a voice still cannot be moved, it is
 * never asked to: it catches up by its speed, a few per cent faster or slower.
 *
 * **No voice without its picture:** the voice plays only while the picture really moves, from its
 * 'playing' to its pause, its wait for data, its end or an error.
 */

/** The parts of an HTMLMediaElement the follower uses (a fake one in the tests). */
export interface Media {
  currentTime: number;
  readonly paused: boolean;
  playbackRate: number;
  /** 0 before the browser has loaded anything (iOS loads nothing until play()). */
  readonly readyState?: number;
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

const nameOf = (error: unknown): string =>
  typeof error === 'object' && error !== null && 'name' in error
    ? String((error as { name: unknown }).name)
    : String(error);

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
 * the language heard; only its sound plays.
 */
export class AudioFollower {
  private readonly listeners: ReadonlyArray<readonly [string, () => void]>;
  private readonly soundListeners: ReadonlyArray<readonly [Sound, () => void]>;
  /** Whether the picture is really moving: from its 'playing' to its pause, wait, end or error. */
  private moving = false;
  private muted = false;
  /** The last play() a browser rejected, as "<element> <error name>", for the diagnostics. */
  lastRejected: string | null = null;

  constructor(
    private readonly video: Media,
    private readonly sounds: ReadonlyMap<string, Sound>,
    private heard: string,
  ) {
    const halt = () => {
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
      ['seeking', () => this.alignHeard(true)],
      ['seeked', () => this.alignHeard(true)],
      ['ratechange', () => this.each((sound) => (sound.playbackRate = this.video.playbackRate))],
      ['timeupdate', () => this.check()],
    ];
    for (const [type, listener] of this.listeners) video.addEventListener(type, listener);
    // A voice that has just learnt its length (iOS loads it only once played) is put in step.
    this.soundListeners = [...sounds.values()].map((sound) => [
      sound,
      () => {
        if (sound === this.sounds.get(this.heard)) this.align(sound, true);
      },
    ]);
    for (const [sound, listener] of this.soundListeners)
      sound.addEventListener('loadedmetadata', listener);
    this.mute();
  }

  /**
   * Plays the picture and the voice heard, and says whether they play. Call it from the viewer's
   * press itself where it can be: iOS lets a page start sound only inside a press. When the
   * browser refuses the voice, everything is paused, and this gives `false`: a silent clip is not
   * what the viewer asked for, and Play then starts both. The voice waits for the picture's
   * 'playing'.
   */
  async play(): Promise<boolean> {
    const heard = this.sounds.get(this.heard);
    if (heard) {
      this.align(heard, true);
      heard.playbackRate = this.video.playbackRate;
    }
    let started: Promise<void> | void = undefined;
    try {
      started = heard?.play();
    } catch (error) {
      started = Promise.reject(error);
    }
    this.tryPlay(this.video, 'picture');
    try {
      await started;
    } catch (error) {
      this.lastRejected = `voice ${this.heard} ${nameOf(error)}`;
      if (isRefused(error)) {
        this.pause();
        return false;
      }
      // Abandoned: started again by the picture's 'playing'.
    }
    // Until the picture moves, no voice: 'playing' starts it.
    if (!this.moving) heard?.pause();
    return true;
  }

  /** Pauses the picture and the voice. */
  pause(): void {
    this.video.pause();
    this.each((sound) => sound.pause());
  }

  /** Jumps to a moment of the clip; the voice follows. */
  seek(seconds: number): void {
    this.video.currentTime = seconds;
    this.alignHeard(true);
  }

  /** Mutes or unmutes the voice heard (the clip itself has none). */
  setMuted(muted: boolean): void {
    this.muted = muted;
    this.mute();
  }

  /**
   * Another language heard: the old voice pauses, the new one goes to the picture's moment and
   * plays if the picture does. Call it from the press on a language button where it can be: iOS
   * lets a page start an element's sound only inside a press.
   */
  setHeard(heard: string): void {
    if (heard === this.heard || !this.sounds.has(heard)) return;
    this.sounds.get(this.heard)?.pause();
    this.heard = heard;
    this.mute();
    const sound = this.sounds.get(heard);
    if (!sound) return;
    this.align(sound, true);
    sound.playbackRate = this.video.playbackRate;
    if (this.moving) this.tryPlay(sound, `voice ${heard}`);
  }

  /** Stops following: the listeners go, and the sounds stop. */
  dispose(): void {
    for (const [type, listener] of this.listeners) this.video.removeEventListener(type, listener);
    for (const [sound, listener] of this.soundListeners)
      sound.removeEventListener('loadedmetadata', listener);
    this.each((sound) => sound.pause());
  }

  /** A play() that a browser refuses (no press yet) or abandons is not an error; it is noted. */
  private tryPlay(media: Media, label: string): void {
    try {
      void Promise.resolve(media.play()).catch((error: unknown) => {
        this.lastRejected = `${label} ${nameOf(error)}`;
      });
    } catch (error) {
      // An older browser's play() throws instead of returning a promise.
      this.lastRejected = `${label} ${nameOf(error)}`;
    }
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
    const heard = this.sounds.get(this.heard);
    this.each((sound) => sound !== heard && sound.pause());
    if (!heard) return;
    this.align(heard, true);
    if (heard.paused) this.tryPlay(heard, `voice ${this.heard}`);
  }

  private alignHeard(exact: boolean): void {
    const heard = this.sounds.get(this.heard);
    if (heard) this.align(heard, exact);
  }

  /**
   * Puts a sound at the picture's moment, if it is further away than allowed and the browser can
   * move it there; before it has loaded anything, the moment is where it will start. It plays at
   * the picture's speed.
   */
  private align(sound: Sound, exact: boolean): void {
    const target = this.video.currentTime;
    const limit = exact ? IN_STEP_SECONDS : DRIFT_SECONDS;
    if (
      Math.abs(sound.currentTime - target) > limit &&
      (sound.readyState === 0 || canMoveTo(sound, target))
    ) {
      sound.currentTime = target;
    }
    sound.playbackRate = this.video.playbackRate;
  }

  /**
   * While it plays: the voice far off jumps back where it can; a little off, or one that cannot
   * jump, it catches up by its speed.
   */
  private check(): void {
    if (!this.moving) return;
    const sound = this.sounds.get(this.heard);
    if (!sound) return;
    // A voice still moving to the last moment is left to get there, so that a slow network does
    // not get one jump after another.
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
    if (sound.paused) this.tryPlay(sound, `voice ${this.heard}`);
  }
}
