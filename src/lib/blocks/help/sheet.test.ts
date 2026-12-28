// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { whenGone, whenSeen } from './sheet';

afterEach(() => vi.unstubAllGlobals());

/** An IntersectionObserver whose watcher the test tells what is in the window. */
function watched() {
  const disconnect = vi.fn();
  let tell: (seen: boolean) => void = () => {};
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(told: (entries: { isIntersecting: boolean }[]) => void) {
        tell = (isIntersecting) => told([{ isIntersecting }]);
      }
      observe() {}
      disconnect = disconnect;
    },
  );
  return { tell: (seen: boolean) => tell(seen), disconnect };
}

describe('the one-time tip on a touch screen', () => {
  it('waits until the blocks are in the window, and comes once', () => {
    const { tell, disconnect } = watched();
    const show = vi.fn();
    whenSeen(document.createElement('div'), show);
    tell(false);
    expect(show).not.toHaveBeenCalled();
    tell(true);
    expect(show).toHaveBeenCalledOnce();
    expect(disconnect).toHaveBeenCalledOnce();
  });

  it('comes at once where the browser cannot tell', () => {
    vi.stubGlobal('IntersectionObserver', undefined);
    const show = vi.fn();
    whenSeen(document.createElement('div'), show);
    expect(show).toHaveBeenCalledOnce();
  });

  it('goes with the blocks when another page is opened, and not before', async () => {
    const blocks = document.createElement('div');
    const beside = document.createElement('p');
    document.body.append(blocks, beside);
    const gone = vi.fn();
    whenGone(blocks, gone);
    beside.remove();
    await Promise.resolve();
    expect(gone).not.toHaveBeenCalled();
    blocks.remove();
    await Promise.resolve();
    expect(gone).toHaveBeenCalledOnce();
  });

  it('is watched no longer once it has gone by itself', async () => {
    const blocks = document.createElement('div');
    document.body.append(blocks);
    const gone = vi.fn();
    whenGone(blocks, gone)();
    blocks.remove();
    await Promise.resolve();
    expect(gone).not.toHaveBeenCalled();
  });
});
