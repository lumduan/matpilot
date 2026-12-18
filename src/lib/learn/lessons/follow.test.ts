import { describe, expect, it } from 'vitest';
import { AudioFollower, CATCH_UP, DRIFT_SECONDS, canMoveTo, type Sound } from './follow';

/** A media element with no media: it keeps its time and state, and fires the events it is told. */
class FakeMedia implements Sound {
  currentTime = 0;
  paused = true;
  playbackRate = 1;
  muted = false;
  seeking = false;
  readyState = 4;
  /** Where it can be moved to; by default anywhere. [[0, 0]] is a host that answers no ranges. */
  ranges: Array<[number, number]> | null = null;
  /** What play() does: plays, or is refused as a browser refuses sound the page starts itself. */
  refuse = false;
  /** Whether play() gets it moving at once ('playing'), or it waits for data that never comes. */
  arrives = true;
  private readonly listeners = new Map<string, Set<() => void>>();

  get seekable() {
    const ranges = this.ranges;
    if (!ranges) return undefined;
    return {
      length: ranges.length,
      start: (index: number) => ranges[index]![0],
      end: (index: number) => ranges[index]![1],
    };
  }

  play(): Promise<void> {
    if (this.refuse && !this.muted) {
      return Promise.reject(Object.assign(new Error('no press'), { name: 'NotAllowedError' }));
    }
    if (this.paused) {
      this.paused = false;
      this.emit('play');
      if (this.arrives) this.emit('playing');
    }
    return Promise.resolve();
  }

  pause(): void {
    if (this.paused) return;
    this.paused = true;
    this.emit('pause');
  }

  addEventListener(type: string, listener: () => void): void {
    if (!this.listeners.has(type)) this.listeners.set(type, new Set());
    this.listeners.get(type)?.add(listener);
  }

  removeEventListener(type: string, listener: () => void): void {
    this.listeners.get(type)?.delete(listener);
  }

  emit(type: string): void {
    for (const listener of [...(this.listeners.get(type) ?? [])]) listener();
  }

  listening(): number {
    return [...this.listeners.values()].reduce((sum, set) => sum + set.size, 0);
  }
}

/** Lets play() calls, which settle on a later turn, happen. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

function trio(heard = 'en') {
  const video = new FakeMedia();
  const en = new FakeMedia();
  const th = new FakeMedia();
  const follower = new AudioFollower(
    video,
    new Map([
      ['en', en],
      ['th', th],
    ]),
    heard,
  );
  return { video, en, th, follower };
}

describe('AudioFollower', () => {
  it('plays the picture and only the voice heard; the other waits, paused and muted', async () => {
    const { video, en, th, follower } = trio();
    video.currentTime = 12;
    expect(await follower.play()).toBe(true);
    expect([video.paused, en.paused, th.paused]).toEqual([false, false, true]);
    expect(en.currentTime).toBe(12);
    expect([en.muted, th.muted]).toEqual([false, true]);
  });

  it('changes the language: the old voice pauses, the new one plays from the picture’s moment', async () => {
    const { video, en, th, follower } = trio();
    await follower.play();
    video.currentTime = en.currentTime = 30;
    follower.setHeard('th');
    expect([en.paused, th.paused, video.paused]).toEqual([true, false, false]);
    expect([en.muted, th.muted]).toEqual([true, false]);
    expect(th.currentTime).toBe(30);
    video.currentTime = 41;
    follower.setHeard('en');
    expect([en.paused, th.paused]).toEqual([false, true]);
    expect(en.currentTime).toBe(41);
  });

  it('gives a voice that has loaded nothing yet the picture’s moment to start at (iOS)', async () => {
    const { video, th, follower } = trio();
    await follower.play();
    Object.assign(th, { readyState: 0, ranges: [] });
    video.currentTime = 50;
    follower.setHeard('th');
    expect(th.currentTime).toBe(50);
  });

  it('puts the voice heard in step once it has learnt its length', async () => {
    const { video, en, follower } = trio();
    await follower.play();
    video.currentTime = 20;
    en.currentTime = 0;
    en.emit('loadedmetadata');
    expect(en.currentTime).toBe(20);
  });

  it('does not start the new voice while the picture is still', () => {
    const { en, th, follower } = trio();
    follower.setHeard('th');
    expect([en.paused, th.paused]).toEqual([true, true]);
  });

  it('pauses everything when the browser refuses the voice, and notes it', async () => {
    const { video, en, th, follower } = trio();
    en.refuse = true;
    expect(await follower.play()).toBe(false);
    expect([video.paused, en.paused, th.paused]).toEqual([true, true, true]);
    expect(follower.lastRejected).toBe('voice en NotAllowedError');
    en.refuse = false;
    expect(await follower.play()).toBe(true);
    expect(video.paused).toBe(false);
  });

  it('plays no voice until the picture moves, and starts it when it does', async () => {
    const { video, en, th, follower } = trio();
    video.arrives = false;
    expect(await follower.play()).toBe(true);
    expect([en.paused, th.paused]).toEqual([true, true]);
    video.emit('timeupdate');
    await settle();
    expect(en.paused).toBe(true);
    video.emit('playing');
    await settle();
    expect([en.paused, th.paused]).toEqual([false, true]);
  });

  it('stops the voice when the picture fails, and does not start it again', async () => {
    const { video, en, th, follower } = trio();
    await follower.play();
    video.emit('error');
    expect([en.paused, th.paused]).toEqual([true, true]);
    video.emit('timeupdate');
    follower.setHeard('th');
    await settle();
    expect([en.paused, th.paused]).toEqual([true, true]);
  });

  it('notes a picture whose play() the browser rejected', async () => {
    const { video, follower } = trio();
    video.play = () => Promise.reject(Object.assign(new Error('x'), { name: 'NotSupportedError' }));
    await follower.play();
    await settle();
    expect(follower.lastRejected).toBe('picture NotSupportedError');
  });

  it('pauses the voice when the picture pauses, from any control', async () => {
    const { video, en, follower } = trio();
    await follower.play();
    video.pause();
    expect(en.paused).toBe(true);
  });

  it('moves the voice heard when the picture jumps', async () => {
    const { video, en, th, follower } = trio();
    await follower.play();
    video.currentTime = 50;
    video.emit('seeked');
    expect(en.currentTime).toBe(50);
    follower.seek(42);
    expect([video.currentTime, en.currentTime]).toEqual([42, 42]);
    expect(th.currentTime).toBe(0);
  });

  it(`leaves a small drift to its speed, and moves back one over ${DRIFT_SECONDS} s`, async () => {
    const { video, en, follower } = trio();
    await follower.play();
    video.currentTime = 20;
    en.currentTime = 20.1;
    video.emit('timeupdate');
    expect(en.currentTime).toBe(20.1);
    expect(en.playbackRate).toBeCloseTo(1 - 0.05);
    en.currentTime = 20.01;
    video.emit('timeupdate');
    expect(en.playbackRate).toBe(1);
    en.currentTime = 20.4;
    video.emit('timeupdate');
    expect(en.currentTime).toBe(20);
  });

  it('never asks a voice to jump where the browser cannot move it, and catches up by speed', async () => {
    const { video, en, follower } = trio();
    // A host that answers no ranges: the browser can move a voice to its start only.
    en.ranges = [[0, 0]];
    await follower.play();
    video.currentTime = 10;
    en.currentTime = 9;
    video.emit('timeupdate');
    expect(en.currentTime).toBe(9);
    expect(en.playbackRate).toBeCloseTo(1 + CATCH_UP);
    en.currentTime = 11;
    video.emit('timeupdate');
    expect(en.currentTime).toBe(11);
    expect(en.playbackRate).toBeCloseTo(1 - CATCH_UP);
    video.emit('seeked');
    expect(en.currentTime).toBe(11);
  });

  it('knows where a media element can be moved to', () => {
    const media = new FakeMedia();
    expect(canMoveTo(media, 99)).toBe(true);
    media.ranges = [[0, 0]];
    expect(canMoveTo(media, 0)).toBe(true);
    expect(canMoveTo(media, 5)).toBe(false);
    media.ranges = [[0, 158.7]];
    expect(canMoveTo(media, 158.7)).toBe(true);
  });

  it('lets a voice still moving to a moment get there before moving it again', async () => {
    const { video, en, follower } = trio();
    await follower.play();
    video.currentTime = 30;
    en.currentTime = 29;
    en.seeking = true;
    video.emit('timeupdate');
    expect(en.currentTime).toBe(29);
    en.seeking = false;
    video.emit('timeupdate');
    expect(en.currentTime).toBe(30);
  });

  it('mutes and unmutes the voice heard; the others stay muted', () => {
    const { en, th, follower } = trio();
    follower.setMuted(true);
    expect([en.muted, th.muted]).toEqual([true, true]);
    follower.setMuted(false);
    expect([en.muted, th.muted]).toEqual([false, true]);
  });

  it('plays the voices at the picture’s speed', () => {
    const { video, en, th } = trio();
    video.playbackRate = 1.5;
    video.emit('ratechange');
    expect([en.playbackRate, th.playbackRate]).toEqual([1.5, 1.5]);
  });

  it('waits with the picture while it waits for data', async () => {
    const { video, en, follower } = trio();
    await follower.play();
    video.emit('waiting');
    expect(en.paused).toBe(true);
    video.emit('timeupdate');
    await settle();
    expect(en.paused).toBe(true);
    video.emit('playing');
    await settle();
    expect(en.paused).toBe(false);
  });

  it('stops with the picture at its end', async () => {
    const { video, en, follower } = trio();
    await follower.play();
    video.emit('ended');
    expect(en.paused).toBe(true);
  });

  it('stops listening and stops the voices when disposed', async () => {
    const { video, en, th, follower } = trio();
    await follower.play();
    follower.dispose();
    expect([en.paused, th.paused]).toEqual([true, true]);
    expect(video.listening()).toBe(0);
    expect(en.listening()).toBe(0);
  });
});
