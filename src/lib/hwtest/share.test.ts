import { describe, expect, it, vi } from 'vitest';
import { copyText } from './share';

describe('copyText', () => {
  it('writes the text through the Clipboard API', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    const older = vi.fn(async () => true);
    expect(await copyText('report', { clipboard: { writeText } }, older)).toBe(true);
    expect(older).not.toHaveBeenCalled();
    expect(writeText).toHaveBeenCalledWith('report');
  });

  it('copies the older way without the Clipboard API or when it refuses', async () => {
    const writeText = vi.fn(() => Promise.reject(new Error('NotAllowedError')));
    for (const nav of [{}, { clipboard: { writeText } }]) {
      const older = vi.fn(async () => true);
      expect(await copyText('report', nav, older)).toBe(true);
      expect(older).toHaveBeenCalledWith('report');
      expect(await copyText('report', nav, async () => false)).toBe(false);
    }
  });

  it('resolves false where there is no page to copy from', async () => {
    expect(await copyText('report', {})).toBe(false);
    expect(await copyText('report', undefined)).toBe(false);
  });
});
