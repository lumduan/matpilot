import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  BLOCK_WORDS_STORAGE_KEY,
  blockLocaleFor,
  blocksTranslated,
  chooseBlocksTranslated,
  subscribeBlockWords,
} from './block-words';
import { asBlocksShown, quoteKey, withEnglishBlocks } from './block-quotes';
import { translate } from './words';

/** A pretend page: its storage and other tabs' "storage" events. */
function fakePage() {
  const stored = new Map<string, string>();
  const listeners = new Set<(event: { key: string | null }) => void>();
  const window = {
    localStorage: {
      getItem: (key: string) => stored.get(key) ?? null,
      setItem: (key: string, value: string) => void stored.set(key, value),
      removeItem: (key: string) => void stored.delete(key),
    },
    addEventListener: (_kind: string, listener: (event: { key: string | null }) => void) =>
      listeners.add(listener),
    removeEventListener: (_kind: string, listener: (event: { key: string | null }) => void) =>
      listeners.delete(listener),
  };
  return {
    window,
    stored,
    storageEvent: (key: string | null) => {
      for (const listener of [...listeners]) listener({ key });
    },
    listening: () => listeners.size,
  };
}

let page: ReturnType<typeof fakePage>;

beforeEach(() => {
  page = fakePage();
  vi.stubGlobal('window', page.window);
  // Forget the choice of the test before, as when another tab clears the site's storage.
  const stop = subscribeBlockWords(() => undefined);
  page.storageEvent(null);
  stop();
});

describe('the blocks’ language choice (2026-12-14)', () => {
  it('starts with English blocks, and in the built page too', () => {
    expect(blocksTranslated()).toBe(false);
    vi.unstubAllGlobals();
    expect(blocksTranslated()).toBe(false);
  });

  it('keeps the button’s choice in this browser, and tells whoever listens', () => {
    const heard = vi.fn();
    const stop = subscribeBlockWords(heard);
    chooseBlocksTranslated(true);
    expect(page.stored.get(BLOCK_WORDS_STORAGE_KEY)).toBe('translated');
    expect(blocksTranslated()).toBe(true);
    chooseBlocksTranslated(false);
    expect(page.stored.has(BLOCK_WORDS_STORAGE_KEY)).toBe(false);
    expect(blocksTranslated()).toBe(false);
    expect(heard).toHaveBeenCalledTimes(2);
    stop();
    expect(page.listening()).toBe(0);
  });

  it('follows another tab’s choice', () => {
    const heard = vi.fn();
    const stop = subscribeBlockWords(heard);
    page.stored.set(BLOCK_WORDS_STORAGE_KEY, 'translated');
    page.storageEvent(BLOCK_WORDS_STORAGE_KEY);
    expect(heard).toHaveBeenCalledTimes(1);
    expect(blocksTranslated()).toBe(true);
    page.storageEvent('another.key');
    expect(heard).toHaveBeenCalledTimes(1);
    stop();
  });

  it('still works on this page where storage is blocked', () => {
    page.window.localStorage.setItem = () => {
      throw new Error('blocked');
    };
    page.window.localStorage.getItem = () => {
      throw new Error('blocked');
    };
    expect(blocksTranslated()).toBe(false);
    chooseBlocksTranslated(true);
    expect(blocksTranslated()).toBe(true);
  });

  it('makes the blocks speak the language shown only when translated', () => {
    expect(blockLocaleFor('th', false)).toBe('en');
    expect(blockLocaleFor('th', true)).toBe('th');
    expect(blockLocaleFor('en', true)).toBe('en');
    expect(blockLocaleFor('en', false)).toBe('en');
  });
});

describe('a Thai text’s quoted blocks, as the blocks are shown', () => {
  it('quotes the English block while the blocks are English', () => {
    const hint = 'ลอง “เลี้ยว ซ้าย 45°” แล้ว “เคลื่อนที่ เดินหน้า 570 mm”';
    expect(withEnglishBlocks('th', hint)).toBe('ลอง “turn left 45°” แล้ว “move forward 570 mm”');
    expect(asBlocksShown('th', false, hint)).toBe(withEnglishBlocks('th', hint));
    expect(asBlocksShown('th', true, hint)).toBe(hint);
  });

  it('reads a quote broken over lines, as the Docs’ source has them', () => {
    expect(quoteKey('  เมื่อโปรแกรม\n      เริ่ม ')).toBe('เมื่อโปรแกรม เริ่ม');
    expect(withEnglishBlocks('th', 'ไว้ใต้ “เมื่อโปรแกรมเริ่ม”')).toBe(
      'ไว้ใต้ “when the program starts”',
    );
    expect(withEnglishBlocks('th', 'ใต้ “ทำซ้ำ\n   4 ครั้ง”')).toBe('ใต้ “repeat 4 times”');
  });

  it('leaves what is not a block, and English, as it is', () => {
    const story = 'เส้นแดงแปลว่า “หยุดตรงนี้” และ “บ้านสีเขียว”';
    expect(withEnglishBlocks('th', story)).toBe(story);
    expect(withEnglishBlocks('en', '“move forward 300 mm”')).toBe('“move forward 300 mm”');
  });
});

describe('the site’s Thai words name the blocks as they are shown', () => {
  it('quotes a block in English, or in Thai once translated', () => {
    expect(translate('th', 'check.noStart', {}, false)).toBe(
      'วางบล็อกไว้ใต้ “when the program starts”',
    );
    expect(translate('th', 'check.noStart', {}, true)).toBe('วางบล็อกไว้ใต้ “เมื่อโปรแกรมเริ่ม”');
    expect(translate('en', 'check.noStart', {}, false)).toBe(
      translate('en', 'check.noStart', {}, true),
    );
  });

  it('names a category of blocks outside a quote as the toolbox does', () => {
    expect(translate('th', 'blocks.pad.stale', {}, false)).toContain('หมวด Controller');
    expect(translate('th', 'blocks.pad.stale', {}, false)).toContain('“repeat forever”');
    expect(translate('th', 'blocks.pad.stale', {}, true)).toContain('หมวดจอย');
    expect(translate('th', 'tabs.noFunctions', { tab: 'arm' }, false)).toBe(
      'แท็บ “arm” ยังไม่มีฟังก์ชัน จึงยังไม่มีไฟล์ Python เพิ่มบล็อก “define” จากหมวด Functions',
    );
  });

  it('follows this browser’s choice when not told', () => {
    expect(translate('th', 'check.noStart')).toContain('when the program starts');
    chooseBlocksTranslated(true);
    expect(translate('th', 'check.noStart')).toContain('เมื่อโปรแกรมเริ่ม');
  });
});
