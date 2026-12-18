import { describe, expect, it } from 'vitest';
import { AudioFollower, DRIFT_SECONDS, type Sound } from './follow';

/** A media element with no media: it keeps its time and state, and fires the events it is told. */
class FakeMedia implements Sound {
  currentTime = 0;
  paused = true;
  playbackRate = 1;
  src = '';
  muted = false;
  seeking = false;
  /** What play() does: plays, or is refused as a browser refuses sound the page starts itself. */
  refuse = false;
  private readonly listeners = new Map<string, Set<() => void>>();

  play(): Promise<void> {
    if (this.refuse) {
      return Promise.reject(Object.assign(new Error('no press'), { name: 'NotAllowedError' }));
    }
    if (this.paused) {
      this.paused = false;
      this.emit('play');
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

/** Lets the follower's play() calls, which settle on a later turn, happen. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

function pair() {
  const video = new FakeMedia();
  const sound = new FakeMedia();
  const follower = new AudioFollower(video, sound);
  follower.setSource('/lessons/u01-moves.en.m4a');
  sound.emit('loadedmetadata');
  return { video, sound, follower };
}

describe('AudioFollower', () => {
  it('starts the sound at the picture’s moment, and says it plays', async () => {
    const { video, sound, follower } = pair();
    video.currentTime = 12;
    expect(await follower.play()).toBe(true);
    expect(video.paused).toBe(false);
    expect(sound.paused).toBe(false);
    expect(sound.currentTime).toBe(12);
  });

  it('pauses the picture too when the browser refuses the sound', async () => {
    const { video, sound, follower } = pair();
    sound.refuse = true;
    expect(await follower.play()).toBe(false);
    expect(video.paused).toBe(true);
    expect(sound.paused).toBe(true);
    sound.refuse = false;
    expect(await follower.play()).toBe(true);
    expect(video.paused).toBe(false);
  });

  it('pauses the sound when the picture pauses, from any control', async () => {
    const { video, sound, follower } = pair();
    await follower.play();
    video.pause();
    expect(sound.paused).toBe(true);
  });

  it('moves the sound when the picture jumps', async () => {
    const { video, sound, follower } = pair();
    await follower.play();
    video.currentTime = 50;
    video.emit('seeked');
    expect(sound.currentTime).toBe(50);
  });

  it(`leaves a small drift alone, and pulls back one over ${DRIFT_SECONDS} s`, async () => {
    const { video, sound, follower } = pair();
    await follower.play();
    video.currentTime = 20;
    sound.currentTime = 20.1;
    video.emit('timeupdate');
    expect(sound.currentTime).toBe(20.1);
    sound.currentTime = 20.4;
    video.emit('timeupdate');
    expect(sound.currentTime).toBe(20);
  });

  it('lets a sound still moving to a moment get there before moving it again', async () => {
    const { video, sound, follower } = pair();
    await follower.play();
    video.currentTime = 30;
    sound.currentTime = 29;
    sound.seeking = true;
    video.emit('timeupdate');
    expect(sound.currentTime).toBe(29);
    sound.seeking = false;
    video.emit('timeupdate');
    expect(sound.currentTime).toBe(30);
  });

  it('jumps and mutes through the follower', () => {
    const { video, sound, follower } = pair();
    follower.seek(42);
    expect(video.currentTime).toBe(42);
    expect(sound.currentTime).toBe(42);
    follower.setMuted(true);
    expect(sound.muted).toBe(true);
  });

  it('plays the sound at the picture’s speed', () => {
    const { video, sound } = pair();
    video.playbackRate = 1.5;
    video.emit('ratechange');
    expect(sound.playbackRate).toBe(1.5);
  });

  it('goes on from the same moment in another language', async () => {
    const { video, sound, follower } = pair();
    await follower.play();
    video.currentTime = 30;
    follower.setSource('/lessons/u01-moves.th.m4a');
    expect(sound.src).toBe('/lessons/u01-moves.th.m4a');
    expect(sound.paused).toBe(true);
    sound.currentTime = 0; // a new file starts at its beginning
    sound.emit('loadedmetadata');
    await settle();
    expect(sound.currentTime).toBe(30);
    expect(sound.paused).toBe(false);
  });

  it('does not start the new language’s sound while the picture is paused', async () => {
    const { video, sound, follower } = pair();
    video.currentTime = 8;
    follower.setSource('/lessons/u01-moves.th.m4a');
    sound.emit('loadedmetadata');
    await settle();
    expect(sound.paused).toBe(true);
    expect(sound.currentTime).toBe(8);
  });

  it('changes nothing for the same source again', async () => {
    const { sound, follower } = pair();
    await follower.play();
    follower.setSource('/lessons/u01-moves.en.m4a');
    expect(sound.paused).toBe(false);
  });

  it('waits with the picture while it waits for data', async () => {
    const { video, sound, follower } = pair();
    await follower.play();
    video.emit('waiting');
    expect(sound.paused).toBe(true);
    video.emit('timeupdate');
    await settle();
    expect(sound.paused).toBe(true);
    video.emit('playing');
    await settle();
    expect(sound.paused).toBe(false);
  });

  it('stops with the picture at its end', async () => {
    const { video, sound, follower } = pair();
    await follower.play();
    video.emit('ended');
    expect(sound.paused).toBe(true);
  });

  it('stops listening and stops the sound when disposed', async () => {
    const { video, sound, follower } = pair();
    await follower.play();
    follower.dispose();
    expect(sound.paused).toBe(true);
    expect(video.listening()).toBe(0);
    expect(sound.listening()).toBe(0);
  });
});
