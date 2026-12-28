import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { asBlocksShown } from './block-quotes';
import { EN } from './en';
import { LOCALE_STORAGE_KEY } from './locales';
import {
  chooseLocaleHere,
  resetLocaleStore,
  showWith,
  shownLocale,
  subscribeLocale,
} from './store';
import { addWords, fetchWords, forgetWords, wordsHere } from './tables';
import { TH } from './th';
import { THAI } from './thai';
import { translate } from './words';

/** A page of a visitor who chose Thai. */
function thaiVisitor(): void {
  const stored = new Map([[LOCALE_STORAGE_KEY, 'th']]);
  vi.stubGlobal('window', {
    localStorage: {
      getItem: (key: string) => stored.get(key) ?? null,
      setItem: (key: string, value: string) => void stored.set(key, value),
    },
    navigator: { languages: ['th'] },
    addEventListener: () => {},
    removeEventListener: () => {},
  });
}

describe('a language’s words, loaded when it is first shown', () => {
  beforeEach(() => {
    forgetWords();
    resetLocaleStore();
  });
  afterEach(() => {
    addWords('th', THAI);
    resetLocaleStore();
  });

  it('has English always, and says an English word while Thai is not in', () => {
    expect(wordsHere('en')).toBe(true);
    expect(wordsHere('th')).toBe(false);
    expect(translate('th', 'nav.learn')).toBe(EN['nav.learn']);
    expect(asBlocksShown('th', false, 'วาง “เดินหน้า”')).toBe('วาง “เดินหน้า”');
  });

  it('loads Thai once, whoever asks', async () => {
    const load = vi.fn(() => Promise.resolve(THAI));
    const [first, second] = await Promise.all([
      fetchWords('th', false, load),
      fetchWords('th', false, load),
    ]);
    expect([first, second]).toEqual([true, true]);
    expect(load).toHaveBeenCalledTimes(1);
    expect(translate('th', 'nav.learn', {}, true)).toBe(TH['nav.learn']);
    expect(await fetchWords('th', true, load)).toBe(true);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('does not try a failed load again by itself, only when asked again', async () => {
    const load = vi.fn(() => Promise.reject(new Error('no internet')));
    expect(await fetchWords('th', false, load)).toBe(false);
    expect(await fetchWords('th', false, load)).toBe(false);
    expect(load).toHaveBeenCalledTimes(1);
    expect(wordsHere('th')).toBe(false);
    expect(await fetchWords('th', true, () => Promise.resolve(THAI))).toBe(true);
    expect(wordsHere('th')).toBe(true);
  });

  it('shows English until the words are in, then tells the page once', async () => {
    thaiVisitor();
    const heard = vi.fn();
    subscribeLocale(heard);
    for (let i = 0; i < 100; i += 1) expect(shownLocale()).toBe('en');
    await vi.waitFor(() => expect(shownLocale()).toBe('th'));
    expect(heard).toHaveBeenCalledTimes(1);
  });

  it('tells the page once, when the words it loads for itself are in too', async () => {
    thaiVisitor();
    const heard = vi.fn();
    subscribeLocale(heard);
    let arrive = () => {};
    showWith(new Promise<void>((done) => (arrive = done)));
    showWith(Promise.reject(new Error('no internet')));
    shownLocale();
    await vi.waitFor(() => expect(wordsHere('th')).toBe(true));
    await new Promise((done) => setTimeout(done, 20));
    expect(heard).not.toHaveBeenCalled();
    arrive();
    await vi.waitFor(() => expect(heard).toHaveBeenCalledTimes(1));
    expect(shownLocale()).toBe('th');
  });

  it('shows Thai once chosen and loaded, and English at once', async () => {
    thaiVisitor();
    chooseLocaleHere('en');
    expect(shownLocale()).toBe('en');
    const heard = vi.fn();
    subscribeLocale(heard);
    chooseLocaleHere('th');
    expect(shownLocale()).toBe('en');
    await vi.waitFor(() => expect(shownLocale()).toBe('th'));
    // Once for the choice, once for the words.
    expect(heard).toHaveBeenCalledTimes(2);
    chooseLocaleHere('en');
    expect(shownLocale()).toBe('en');
    chooseLocaleHere('th');
    expect(shownLocale()).toBe('th');
  });
});
