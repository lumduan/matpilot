import { describe, expect, it } from 'vitest';
import { browserOf, diagnosisText, mediaFacts, srcKind, thrownFacts } from './diagnose';

const IPHONE_SAFARI =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1';
const IPHONE_CHROME =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/151.0.7922.34 Mobile/15E148 Safari/604.1';
const MAC_SAFARI =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Safari/605.1.15';
const LINUX_CHROME =
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/160.0.0.0 Safari/537.36';
const ANDROID_CHROME =
  'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/151.0.0.0 Mobile Safari/537.36';
const EDGE =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/151.0.0.0 Safari/537.36 Edg/151.0.0.0';
const FIREFOX = 'Mozilla/5.0 (X11; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0';

describe('a lesson clip’s diagnostics (ADR 0030 D11)', () => {
  it('names the browser and system short', () => {
    expect(browserOf(IPHONE_SAFARI)).toBe('iOS 26.1 Safari');
    expect(browserOf(IPHONE_CHROME)).toBe('iOS 18.6 Chrome');
    expect(browserOf(MAC_SAFARI)).toBe('macOS Safari 26.1');
    expect(browserOf(LINUX_CHROME)).toBe('Chrome 160');
    expect(browserOf(LINUX_CHROME.replace('Chrome/', 'HeadlessChrome/'))).toBe('Chrome 160');
    expect(browserOf(ANDROID_CHROME)).toBe('Android Chrome 151');
    expect(browserOf(EDGE)).toBe('Edge 151');
    expect(browserOf(FIREFOX)).toBe('Firefox 146');
    expect(browserOf('')).toBe('unknown browser');
  });

  it('tells a blob address from the host’s', () => {
    expect(srcKind('blob:https://dev.matpilot.pages.dev/1234')).toBe('blob');
    expect(srcKind('https://matpilot.org/lessons/u01-moves.mp4')).toBe('host');
    expect(srcKind('')).toBe('none');
  });

  it('reads a failed element’s facts', () => {
    const facts = mediaFacts({
      error: { code: 4, message: 'MEDIA_ELEMENT_ERROR: Format error' },
      currentSrc: '',
      src: 'blob:https://dev.matpilot.pages.dev/1234',
      readyState: 0,
      networkState: 3,
    });
    expect(facts).toEqual({
      code: 4,
      message: 'MEDIA_ELEMENT_ERROR: Format error',
      src: 'blob',
      readyState: 0,
      networkState: 3,
    });
    expect(
      mediaFacts({ error: null, currentSrc: '', src: '', readyState: 1, networkState: 2 }).code,
    ).toBe(null);
  });

  it('writes one line a screenshot can carry: the part, its facts, play(), the source, the browser', () => {
    expect(
      diagnosisText({
        part: 'picture',
        media: {
          code: 4,
          message: 'MEDIA_ELEMENT_ERROR: Format error',
          src: 'blob',
          readyState: 0,
          networkState: 3,
        },
        play: 'picture NotAllowedError',
        source: 'saved',
        ranges: false,
        userAgent: IPHONE_SAFARI,
      }),
    ).toBe(
      "picture | MediaError 4 'MEDIA_ELEMENT_ERROR: Format error' | src blob | readyState 0 | networkState 3 | play() picture NotAllowedError | source saved | ranges no | iOS 26.1 Safari",
    );
  });

  it('says what was thrown where no element failed', () => {
    const thrown = thrownFacts(
      Object.assign(new Error('u01-moves.mp4: 206'), { name: 'ClipError' }),
    );
    expect(
      diagnosisText({
        part: 'source',
        thrown,
        source: 'whole u01-moves.mp4',
        ranges: false,
        userAgent: IPHONE_SAFARI,
      }),
    ).toBe(
      "source | ClipError 'u01-moves.mp4: 206' | source whole u01-moves.mp4 | ranges no | iOS 26.1 Safari",
    );
    expect(thrownFacts({ name: 'AbortError', message: 'stopped' })).toEqual({
      name: 'AbortError',
      message: 'stopped',
    });
    expect(thrownFacts('odd')).toEqual({ name: 'string', message: 'odd' });
  });

  it('notes what was seen, and leaves out what is not known', () => {
    expect(
      diagnosisText({
        part: 'picture',
        media: { code: null, message: '', src: 'host', readyState: 0, networkState: 2 },
        note: 'no data 20 s after play()',
        userAgent: LINUX_CHROME,
      }),
    ).toBe(
      'picture | no MediaError | src host | readyState 0 | networkState 2 | no data 20 s after play() | Chrome 160',
    );
  });
});
