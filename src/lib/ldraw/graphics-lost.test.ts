import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AWAY_MS, watchGraphics } from './graphics-lost';

/** A page that can go behind another app. */
class Page extends EventTarget {
  hidden = false;
  put(hidden: boolean) {
    this.hidden = hidden;
    this.dispatchEvent(new Event('visibilitychange'));
  }
}

const lose = (canvas: EventTarget) => canvas.dispatchEvent(new Event('webglcontextlost'));
const giveBack = (canvas: EventTarget) => canvas.dispatchEvent(new Event('webglcontextrestored'));

describe('watchGraphics', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  const start = (lost = false) => {
    const canvas = new EventTarget();
    const page = new Page();
    const onBack = vi.fn();
    const onGone = vi.fn();
    const stop = watchGraphics(canvas, { onBack, onGone }, lost, page);
    return { canvas, page, onBack, onGone, stop };
  };

  it('draws once when the graphics are back in time, and does not call them gone', () => {
    const { canvas, onBack, onGone } = start();
    lose(canvas);
    vi.advanceTimersByTime(AWAY_MS - 1);
    giveBack(canvas);
    vi.advanceTimersByTime(AWAY_MS * 3);
    expect(onBack).toHaveBeenCalledTimes(1);
    expect(onGone).not.toHaveBeenCalled();
  });

  it('says once that they are gone when they stay away', () => {
    const { canvas, page, onGone } = start();
    lose(canvas);
    vi.advanceTimersByTime(AWAY_MS);
    expect(onGone).toHaveBeenCalledTimes(1);
    page.put(true);
    page.put(false);
    vi.advanceTimersByTime(AWAY_MS * 3);
    expect(onGone).toHaveBeenCalledTimes(1);
  });

  it('counts at once for graphics that were away before it was asked to watch', () => {
    const { canvas, onBack, onGone } = start(true);
    vi.advanceTimersByTime(AWAY_MS - 1);
    expect(onGone).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(onGone).toHaveBeenCalledTimes(1);
    const other = start(true);
    giveBack(other.canvas);
    vi.advanceTimersByTime(AWAY_MS * 3);
    expect(other.onBack).toHaveBeenCalledTimes(1);
    expect(other.onGone).not.toHaveBeenCalled();
    giveBack(canvas);
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('waits while the page is behind another app, and counts from its coming back', () => {
    const { canvas, page, onGone } = start();
    page.put(true);
    lose(canvas);
    vi.advanceTimersByTime(AWAY_MS * 10);
    expect(onGone).not.toHaveBeenCalled();
    page.put(false);
    vi.advanceTimersByTime(AWAY_MS - 1);
    expect(onGone).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(onGone).toHaveBeenCalledTimes(1);
  });

  it('says nothing for a page that comes and goes with its graphics, nor after the view went', () => {
    const { canvas, page, onBack, onGone, stop } = start();
    page.put(true);
    page.put(false);
    vi.advanceTimersByTime(AWAY_MS * 3);
    lose(canvas);
    stop();
    vi.advanceTimersByTime(AWAY_MS * 3);
    giveBack(canvas);
    expect(onGone).not.toHaveBeenCalled();
    expect(onBack).not.toHaveBeenCalled();
  });
});
