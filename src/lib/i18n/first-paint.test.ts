import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  holdWords,
  LOCALE_BOOT_SCRIPT,
  pageStarted,
  resetFirstPaint,
  showWords,
  wordsFile,
  WORDS_WAIT_ATTRIBUTE,
  WORDS_WAIT_MORE_MS,
  WORDS_WAIT_MS,
} from './first-paint';
import { addressLocale } from './addresses';
import { chooseLocale, LOCALE_STORAGE_KEY, LOCALE_TAB_KEY } from './locales';

/** A pretend `<html>`: its attributes and `lang`. */
function fakeRoot(lang = 'en') {
  const attributes = new Map<string, string>();
  return {
    lang,
    attributes,
    setAttribute: (name: string, value: string) => void attributes.set(name, value),
    removeAttribute: (name: string) => void attributes.delete(name),
    hasAttribute: (name: string) => attributes.has(name),
    getAttribute: (name: string) => attributes.get(name) ?? null,
  };
}

interface Device {
  readonly saved?: string | null | Error;
  readonly timeZone?: string | null | Error;
  readonly languages?: readonly string[] | null;
  /** The page's address, and the language kept for the tab. */
  readonly path?: string;
  readonly tab?: string | null | Error;
}

/** The head script run as the browser runs it, on a pretend device; what it did to `<html>`. */
function boot(
  { saved = null, timeZone = 'UTC', languages = ['en-US'], path = '/', tab = null }: Device,
  script = LOCALE_BOOT_SCRIPT,
  /** The language the page is built in. */
  built = 'en',
) {
  const links: Record<string, string>[] = [];
  const root = fakeRoot(built);
  const timers: { run: () => void; ms: number }[] = [];
  vi.stubGlobal('window', {
    location: { pathname: path },
    sessionStorage: {
      getItem: (key: string) => {
        if (tab instanceof Error) throw tab;
        return key === LOCALE_TAB_KEY ? tab : null;
      },
    },
    localStorage: {
      getItem: (key: string) => {
        if (saved instanceof Error) throw saved;
        return key === LOCALE_STORAGE_KEY ? saved : null;
      },
    },
    navigator: { languages: languages ?? undefined },
    Intl: {
      DateTimeFormat: () => ({
        resolvedOptions: () => {
          if (timeZone instanceof Error) throw timeZone;
          return { timeZone: timeZone ?? undefined };
        },
      }),
    },
    setTimeout: (run: () => void, ms: number) => timers.push({ run, ms }),
  });
  vi.stubGlobal('document', {
    documentElement: root,
    createElement: () => ({}),
    head: { appendChild: (link: Record<string, string>) => links.push(link) },
  });
  // The script is the string the root layout puts in <head>: run it, as the browser does.
  new Function(script)();
  return { root, timers, links };
}

describe('the head script that decides the language before the page is drawn', () => {
  afterEach(() => vi.unstubAllGlobals());

  const devices: Device[] = [];
  for (const saved of [null, 'en', 'th', 'es', 'fr', '', 'TH', new Error('blocked')]) {
    for (const timeZone of ['UTC', 'Asia/Bangkok', 'Asia/Vientiane', null, new Error('none')]) {
      for (const languages of [
        ['en-US'],
        ['th'],
        ['th-TH', 'en'],
        ['TH-th'],
        ['en', 'th'],
        ['es'],
        ['es-MX', 'en'],
        ['ES-419'],
        ['en', 'es'],
        ['est'],
        [],
        null,
      ]) {
        devices.push({ saved, timeZone, languages });
        // The same devices at a Thai address, and in a tab opened at one (ADR 0048).
        devices.push({ saved, timeZone, languages, path: '/th/learn' });
        for (const tab of ['th', 'xx', new Error('blocked')]) {
          devices.push({ saved, timeZone, languages, path: '/this', tab });
        }
      }
    }
  }

  it.each(devices.map((device) => [JSON.stringify(device), device] as const))(
    'chooses as chooseLocale does: %s',
    (_name, device) => {
      const { root, timers } = boot(device);
      const expected = chooseLocale({
        saved: device.saved instanceof Error ? null : device.saved,
        opened:
          addressLocale(device.path ?? '/') ?? (device.tab instanceof Error ? null : device.tab),
        timeZone: device.timeZone instanceof Error ? null : device.timeZone,
        languages: device.languages,
      });
      // English: nothing changes; another language: `lang`, the words hidden, and a time limit.
      expect(root.lang).toBe(expected);
      expect(root.hasAttribute(WORDS_WAIT_ATTRIBUTE)).toBe(expected !== 'en');
      expect(timers.map((timer) => timer.ms)).toEqual(expected === 'en' ? [] : [WORDS_WAIT_MS]);
    },
  );

  it('shows the words after 3 s when the page has not started', () => {
    const { root, timers } = boot({ timeZone: 'Asia/Bangkok' });
    expect(WORDS_WAIT_MS).toBe(3000);
    expect(root.hasAttribute(WORDS_WAIT_ATTRIBUTE)).toBe(true);
    timers[0]!.run();
    expect(root.hasAttribute(WORDS_WAIT_ATTRIBUTE)).toBe(false);
    expect(timers).toHaveLength(1);
  });

  it('gives a page that has started 3 s more for its words, and no longer', () => {
    const { root, timers } = boot({ timeZone: 'Asia/Bangkok' });
    pageStarted();
    timers[0]!.run();
    expect(root.hasAttribute(WORDS_WAIT_ATTRIBUTE)).toBe(true);
    expect(timers.map((timer) => timer.ms)).toEqual([WORDS_WAIT_MS, WORDS_WAIT_MORE_MS]);
    timers[1]!.run();
    expect(root.hasAttribute(WORDS_WAIT_ATTRIBUTE)).toBe(false);
  });

  it('hides nothing for a page that starts after its words were shown, nor for English', () => {
    const late = boot({ timeZone: 'Asia/Bangkok' });
    late.timers[0]!.run();
    pageStarted();
    expect(late.root.hasAttribute(WORDS_WAIT_ATTRIBUTE)).toBe(false);
    const english = boot({});
    pageStarted();
    expect(english.root.hasAttribute(WORDS_WAIT_ATTRIBUTE)).toBe(false);
  });

  it('asks at once for the words of the language, once the build has named their file', () => {
    const file = '/_next/static/chunks/words.js';
    expect(LOCALE_BOOT_SCRIPT).toContain(wordsFile('th'));
    const built = LOCALE_BOOT_SCRIPT.replaceAll(wordsFile('th'), file);
    expect(boot({ timeZone: 'Asia/Bangkok' }, built).links).toEqual([
      { rel: 'preload', as: 'script', fetchPriority: 'low', href: file },
    ]);
    // Each language its own file, and never another's.
    const both = built.replaceAll(wordsFile('es'), '/_next/static/chunks/es.js');
    expect(boot({ languages: ['es-MX'] }, both).links.map((link) => link.href)).toEqual([
      '/_next/static/chunks/es.js',
    ]);
    expect(boot({ timeZone: 'Asia/Bangkok' }, both).links.map((link) => link.href)).toEqual([file]);
    // Not for English, nor on the dev server, which names no file.
    expect(boot({}, built).links).toEqual([]);
    expect(boot({ timeZone: 'Asia/Bangkok' }).links).toEqual([]);
  });

  it('leaves a page built in Thai as it is, on any device (ADR 0048)', () => {
    const file = '/_next/static/chunks/words.js';
    const script = LOCALE_BOOT_SCRIPT.replaceAll(wordsFile('th'), file);
    for (const device of [{}, { timeZone: 'Asia/Bangkok' }, { saved: 'th' }]) {
      const { root, timers, links } = boot({ ...device, path: '/th' }, script, 'th');
      expect(root.lang).toBe('th');
      expect(root.hasAttribute(WORDS_WAIT_ATTRIBUTE)).toBe(false);
      expect(timers).toEqual([]);
      // It starts once its Thai words are in, so they are asked for at once.
      expect(links.map((link) => link.href)).toEqual([file]);
    }
  });

  it('hides its Thai from a reader who chose English, until the English is there', () => {
    const { root, timers } = boot({ saved: 'en', path: '/th' }, LOCALE_BOOT_SCRIPT, 'th');
    expect(root.lang).toBe('en');
    expect(root.hasAttribute(WORDS_WAIT_ATTRIBUTE)).toBe(true);
    expect(timers.map((timer) => timer.ms)).toEqual([WORDS_WAIT_MS]);
  });

  it('never stops the page, whatever the browser lacks', () => {
    vi.stubGlobal('window', {});
    vi.stubGlobal('document', {});
    expect(() => new Function(LOCALE_BOOT_SCRIPT)()).not.toThrow();
  });

  it('is one line of plain JavaScript, with no closing script tag in it', () => {
    expect(LOCALE_BOOT_SCRIPT).not.toMatch(/\n|<\/script/i);
  });
});

describe('showing the words once they are Thai', () => {
  let root: ReturnType<typeof fakeRoot>;
  const hidden = () => root.hasAttribute(WORDS_WAIT_ATTRIBUTE);
  /** Lets the microtask that shows the words run. */
  const settle = () => new Promise<void>((done) => setTimeout(done, 0));

  beforeEach(() => {
    resetFirstPaint();
    root = fakeRoot('th');
    root.setAttribute(WORDS_WAIT_ATTRIBUTE, '');
    vi.stubGlobal('document', { documentElement: root });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('keeps them hidden while the page still draws the built English', async () => {
    showWords('en', 'th');
    await settle();
    expect(hidden()).toBe(true);
    showWords('th', 'th');
    await settle();
    expect(hidden()).toBe(false);
  });

  it('waits for every part still loading its words, even one that holds in the same commit', async () => {
    showWords('th', 'th');
    const levels = holdWords();
    const docs = holdWords();
    await settle();
    expect(hidden()).toBe(true);
    levels();
    levels();
    await settle();
    expect(hidden()).toBe(true);
    docs();
    await settle();
    expect(hidden()).toBe(false);
  });

  it('does nothing once the time limit has shown the words', async () => {
    root.removeAttribute(WORDS_WAIT_ATTRIBUTE);
    const release = holdWords();
    showWords('th', 'th');
    release();
    await settle();
    expect(hidden()).toBe(false);
  });
});
