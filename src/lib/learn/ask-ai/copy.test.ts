import { describe, expect, it, vi } from 'vitest';
import { copyBox } from './copy';

const box = () => ({ value: 'the whole text', focus: vi.fn(), setSelectionRange: vi.fn() });

describe('copying a text box', () => {
  it('uses the browser’s clipboard, and leaves the box alone', async () => {
    const text = box();
    const writeText = vi.fn(async () => undefined);
    const copySelection = vi.fn(() => true);
    expect(await copyBox(text, { clipboard: { writeText }, copySelection })).toBe(true);
    expect(writeText).toHaveBeenCalledWith('the whole text');
    expect(copySelection).not.toHaveBeenCalled();
    expect(text.setSelectionRange).not.toHaveBeenCalled();
  });

  it.each([
    ['there is none', undefined],
    ['it refuses', { writeText: () => Promise.reject(new Error('NotAllowedError')) }],
  ])('selects the text and copies that way when %s', async (_, clipboard) => {
    const text = box();
    const copySelection = vi.fn(() => true);
    expect(await copyBox(text, { clipboard, copySelection })).toBe(true);
    expect(text.focus).toHaveBeenCalled();
    expect(text.setSelectionRange).toHaveBeenCalledWith(0, 14);
  });

  it('leaves the text selected, and says so, when the browser refuses both ways', async () => {
    const refusing = [
      () => false,
      () => {
        throw new Error('not supported');
      },
    ];
    for (const copySelection of refusing) {
      const text = box();
      expect(await copyBox(text, { clipboard: undefined, copySelection })).toBe(false);
      expect(text.setSelectionRange).toHaveBeenCalledWith(0, 14);
    }
  });
});
