import { describe, expect, it, vi } from 'vitest';
import { ClipElement, type ClipMedia } from './clip-element';

/** A video element with no media: it keeps its time and state, and fires the events it is told. */
class FakeVideo implements ClipMedia {
  currentTime = 0;
  muted = false;
  #src = '';
  paused = true;
  ended = false;
  duration = Number.NaN;
  dataset: Record<string, string | undefined> = {};
  /** Where it can be moved to; by default anywhere. [[0, 0]] is a host that answers no ranges. */
  ranges: Array<[number, number]> | null = null;
  /** What play() does: plays, or is refused as a browser refuses sound the page starts itself. */
  refuse = false;
  readonly plays: string[] = [];
  readonly listeners = new Map<string, Set<() => void>>();

  get src(): string {
    return this.#src;
  }

  /** A new file: the browser starts again, paused, at its start, its length not yet known. */
  set src(url: string) {
    this.#src = url;
    this.paused = true;
    this.currentTime = 0;
    this.duration = Number.NaN;
  }

  get seekable() {
    const ranges = this.ranges;
    if (ranges === null) return undefined;
    return {
      length: ranges.length,
      start: (i: number) => ranges[i]![0],
      end: (i: number) => ranges[i]![1],
    };
  }

  async play(): Promise<void> {
    this.plays.push(this.#src);
    if (this.refuse) throw Object.assign(new Error('no'), { name: 'NotAllowedError' });
    this.paused = false;
  }

  pause(): void {
    this.paused = true;
  }

  addEventListener(type: string, listener: () => void): void {
    if (!this.listeners.has(type)) this.listeners.set(type, new Set());
    this.listeners.get(type)!.add(listener);
  }

  removeEventListener(type: string, listener: () => void): void {
    this.listeners.get(type)?.delete(listener);
  }

  /** The file says its length, as the browser's loadedmetadata. */
  metadata(duration: number): void {
    this.duration = duration;
    for (const listener of this.listeners.get('loadedmetadata') ?? []) listener();
  }
}

const EN = '/lessons/u01-moves.en.mp4';
const TH = '/lessons/u01-moves.th.mp4';

function setUp() {
  const video = new FakeVideo();
  const revoked: string[] = [];
  const element = new ClipElement(video, (url) => revoked.push(url));
  return { video, revoked, element };
}

describe('the one video element a lesson clip plays in (ADR 0030 D5, 2026-12-18 ~19:00)', () => {
  it('puts the first clip in as it opens, playing when asked to start', async () => {
    const { video, element } = setUp();
    expect(element.ready('en', 'stream', () => ({ url: EN, made: null }), true)).toBe(true);
    expect(video.src).toBe(EN);
    expect(video.dataset).toEqual({ locale: 'en', source: 'stream' });
    expect(video.plays).toEqual([EN]);
    expect(element.holds).toEqual({ locale: 'en', source: 'stream' });
    // Found again (the page drawn again): left as it is.
    const file = vi.fn(() => ({ url: EN, made: null }));
    expect(element.ready('en', 'stream', file, true)).toBe(false);
    expect(file).not.toHaveBeenCalled();
    expect(video.plays).toHaveLength(1);
  });

  it('stays paused on Play when the device asks for less motion, or the browser refuses', async () => {
    const { video, element } = setUp();
    element.ready('en', 'stream', () => ({ url: EN, made: null }), false);
    expect(video.plays).toEqual([]);
    video.refuse = true;
    expect(await element.play()).toBe(false);
    expect(element.lastRejected).toBe('NotAllowedError');
    video.refuse = false;
    expect(await element.play()).toBe(true);
    expect(element.lastRejected).toBeNull();
  });

  it('changes language inside the press where it streams, at the same moment, still playing', async () => {
    const { video, element } = setUp();
    element.ready('en', 'stream', () => ({ url: EN, made: null }), true);
    video.metadata(158.7);
    video.currentTime = 42.3;
    element.switchTo('th', TH);
    // The other file is in, and play() was called at once: still inside the press.
    expect(video.src).toBe(TH);
    expect(video.dataset.locale).toBe('th');
    expect(video.plays).toEqual([EN, TH]);
    // Its length known, it goes to the moment the clip was at.
    video.metadata(158.7);
    expect(video.currentTime).toBeCloseTo(42.3, 5);
    // The page then finds the same source: nothing changes.
    expect(element.ready('th', 'stream', () => ({ url: 'never', made: null }), true)).toBe(false);
    expect(video.src).toBe(TH);
  });

  it('pauses where it is until the other language is found, then goes on from there', async () => {
    const { video, element, revoked } = setUp();
    element.ready('en', 'saved', () => ({ url: 'blob:en', made: 'blob:en' }), true);
    video.metadata(158.7);
    video.currentTime = 80;
    element.switchTo('th', null);
    expect(video.paused).toBe(true);
    expect(video.src).toBe('blob:en');
    // The page draws again with the English clip still shown: it does not go back in.
    expect(element.ready('en', 'saved', () => ({ url: 'never', made: null }), true)).toBe(false);
    // Thai found, fetched whole.
    element.ready('th', 'whole', () => ({ url: 'blob:th', made: 'blob:th' }), false);
    expect(video.src).toBe('blob:th');
    expect(video.plays).toEqual(['blob:en', 'blob:th']);
    expect(revoked).toEqual(['blob:en']);
    video.metadata(158.7);
    expect(video.currentTime).toBe(80);
    element.dispose();
    expect(revoked).toEqual(['blob:en', 'blob:th']);
  });

  it('goes on paused when the clip was paused, and from the start when it was there', () => {
    const { video, element } = setUp();
    element.ready('en', 'stream', () => ({ url: EN, made: null }), false);
    element.switchTo('th', TH);
    expect(video.plays).toEqual([]);
    video.metadata(158.7);
    expect(video.currentTime).toBe(0);
    // The same language again: nothing to do.
    element.switchTo('th', TH);
    expect(video.src).toBe(TH);
  });

  it('follows a language changed elsewhere, from where the clip is', () => {
    const { video, element } = setUp();
    element.ready('en', 'stream', () => ({ url: EN, made: null }), true);
    video.metadata(158.7);
    video.currentTime = 12;
    element.ready('th', 'stream', () => ({ url: TH, made: null }), true);
    expect(video.src).toBe(TH);
    expect(video.plays).toEqual([EN, TH]);
    video.metadata(158.7);
    expect(video.currentTime).toBe(12);
  });

  it('moves, and mutes, the one element; never past where the host lets it', () => {
    const { video, element } = setUp();
    element.ready('en', 'stream', () => ({ url: EN, made: null }), false);
    element.seek(30);
    expect(video.currentTime).toBe(30);
    video.ranges = [[0, 0]];
    element.seek(60);
    expect(video.currentTime).toBe(30);
    element.setMuted(true);
    expect(video.muted).toBe(true);
  });
});
