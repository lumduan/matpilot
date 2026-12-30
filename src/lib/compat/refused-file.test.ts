import { describe, expect, it, vi } from 'vitest';
import { canShareFile, refusedFiles, shareFile } from './refused-file';

const FILE = { fileName: 'stars.json', blob: new Blob(['{}'], { type: 'application/json' }) };

describe('a file an app cannot save', () => {
  it('is what the window is about, until it is closed', () => {
    const heard = vi.fn();
    const stop = refusedFiles.subscribe(heard);
    refusedFiles.refuse(FILE);
    expect(refusedFiles.now).toBe(FILE);
    refusedFiles.close();
    refusedFiles.close();
    expect(refusedFiles.now).toBeNull();
    expect(heard).toHaveBeenCalledTimes(2);
    stop();
  });

  it('can be sent only where the device takes files', () => {
    const share = async () => {};
    expect(canShareFile(FILE, {})).toBe(false);
    expect(canShareFile(FILE, { share })).toBe(false);
    expect(canShareFile(FILE, { share, canShare: () => false })).toBe(false);
    expect(
      canShareFile(FILE, {
        share,
        canShare: ({ files }) =>
          files[0]?.name === 'stars.json' && files[0].type === 'application/json',
      }),
    ).toBe(true);
  });

  it('says when it could not be sent, and not when the person closed the sheet', async () => {
    const fails = (name: string) => ({
      share: () => Promise.reject(Object.assign(new Error(name), { name })),
    });
    expect(await shareFile(FILE, { share: async () => {} })).toBe(true);
    expect(await shareFile(FILE, fails('AbortError'))).toBe(true);
    expect(await shareFile(FILE, fails('NotAllowedError'))).toBe(false);
  });
});
