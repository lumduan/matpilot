import { describe, expect, it } from 'vitest';
import {
  addressToOpen,
  detectInApp,
  inAppHere,
  keptOn,
  plainAddress,
  PUT_AWAY,
  tellsOn,
  wayOut,
  type InApp,
} from './in-app';

/**
 * Real user agents, collected on phones by others:
 * [spy] https://github.com/shalanah/inapp-spy/blob/bd32bfd9291c083b7c41b3c09dc8b1c33b5f0b7e/src/tests/mobile.ts
 * [cm]  https://dev.classmethod.jp/articles/liff-vs-line-inappbrowser-user-agent/ (2025-08-18)
 */
const PIXEL =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8 Build/AP2A.240905.003; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/130.0.6723.58 Mobile Safari/537.36';
const IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/22B83';
const APPS: ReadonlyArray<readonly [string, InApp['app'], InApp['os'], string]> = [
  [
    'LINE on an iPhone [cm]',
    'line',
    'ios',
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Safari Line/15.12.1',
  ],
  [
    'LINE on Android [spy]',
    'line',
    'android',
    'Mozilla/5.0 (Linux; Android 6.0.1; D6653 Build/23.5.A.0.575; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/58.0.3029.83 Mobile Safari/537.36 Line/7.4.0/IAB',
  ],
  [
    'Facebook on an iPhone [spy]',
    'facebook',
    'ios',
    `${IPHONE} [FBAN/FBIOS;FBAV/488.0.0.68.101;FBBV/658219612;FBDV/iPhone12,8;FBMD/iPhone;FBSN/iOS;FBSV/18.1;FBSS/2;FBID/phone;FBLC/en_US;FBOP/5;FBRV/0;IABMV/1]`,
  ],
  [
    'Facebook on Android [spy]',
    'facebook',
    'android',
    `${PIXEL} [FB_IAB/FB4A;FBAV/482.0.0.71.108;]`,
  ],
  [
    'Messenger on an iPhone [spy]',
    'messenger',
    'ios',
    'Mozilla/5.0 (iPhone; CPU iPhone OS 10_2_1 like Mac OS X) AppleWebKit/602.4.6 (KHTML, like Gecko) Mobile/14D27 {useragents: [FBAN/MessengerForiOS;FBAV/117.0.0.36.70;FBBV/57539258;FBDV/iPhone7,2;FBMD/iPhone;FBSN/iOS;FBSV/10.2.1;FBSS/2;FBID/phone;FBLC/zh_TW;FBOP/5;FBRV/0]',
  ],
  [
    'Messenger on Android [spy]',
    'messenger',
    'android',
    'Mozilla/5.0 (Linux; Android 6.0.1; D6653 Build/23.5.A.0.575; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/58.0.3029.83 Mobile Safari/537.36 {useragents: [FB_IAB/MESSENGER;FBAV/118.0.0.19.82;]',
  ],
  [
    'Instagram on an iPhone, with a Safari mark [spy]',
    'instagram',
    'ios',
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/22F76 Instagram 393.1.0.36.70 (iPhone15,3; iOS 18_5; en_US; en; scale=3.00; 1290x2796; IABMV/1; 776538208) Safari/604.1)',
  ],
  [
    'Instagram on Android [spy]',
    'instagram',
    'android',
    `${PIXEL} Instagram 355.1.0.44.103 Android (34/14; 420dpi; 1080x2205; Google/google; Pixel 8; shiba; shiba; en_US; 658190016)`,
  ],
  [
    'TikTok on an iPhone, with a Safari mark [spy]',
    'tiktok',
    'ios',
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Safari/604.1 musical_ly_41.9.0',
  ],
  [
    'TikTok on Android [spy]',
    'tiktok',
    'android',
    'Mozilla/5.0 (Linux; Android 14; Pixel 8 Build/UQ1A.240105.004; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/121.0.6167.143 Mobile Safari/537.36 musical_ly_2023303040 JsSdk/1.0 NetType/WIFI Channel/googleplay AppName/musical_ly app_version/33.3.4 ByteLocale/en ByteFullLocale/en Region/US AppId/1233 Spark/1.5.0.5-alpha.2 AppVersion/33.3.4 BytedanceWebview/d8a21c6',
  ],
  ['another app on Android', 'other', 'android', PIXEL],
  ['another app on an iPhone', 'other', 'ios', IPHONE],
];

const BROWSERS: ReadonlyArray<readonly [string, string]> = [
  [
    'Chrome on Android',
    'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/144.0.0.0 Mobile Safari/537.36',
  ],
  [
    'Samsung Internet',
    'Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/28.0 Chrome/130.0.0.0 Mobile Safari/537.36',
  ],
  [
    'Safari on an iPhone',
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
  ],
  [
    'Chrome on an iPhone',
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/140.0.0.0 Mobile/15E148 Safari/604.1',
  ],
  [
    'Firefox on an iPad',
    'Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/145.0 Mobile/15E148 Safari/605.1.15',
  ],
  [
    'Chrome on Windows',
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36',
  ],
  [
    'Safari on a Mac',
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15',
  ],
  ['a link preview', 'facebookexternalhit/1.1;line-poker/1.0'],
  ['nothing', ''],
];

describe('which app the page is open in', () => {
  it.each(APPS)('%s', (_name, app, os, userAgent) => {
    expect(detectInApp({ userAgent })).toEqual({ app, os });
  });

  it.each(BROWSERS)('no app: %s', (_name, userAgent) => {
    expect(detectInApp({ userAgent, maxTouchPoints: 0 })).toBeNull();
  });

  it('is no app when MatPilot runs from the home screen, though an iPhone gives it no Safari mark', () => {
    expect(detectInApp({ userAgent: IPHONE, standalone: true })).toBeNull();
    const nav = { userAgent: IPHONE, maxTouchPoints: 5 };
    expect(inAppHere({ navigator: nav })).toEqual({ app: 'other', os: 'ios' });
    expect(inAppHere({ navigator: { ...nav, standalone: true } })).toBeNull();
    expect(inAppHere({ navigator: nav, matchMedia: () => ({ matches: true }) })).toBeNull();
  });

  it('knows an iPad that says it is a Mac by its touch screen', () => {
    const userAgent =
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko)';
    expect(detectInApp({ userAgent, maxTouchPoints: 5 })).toEqual({ app: 'other', os: 'ios' });
    expect(detectInApp({ userAgent, maxTouchPoints: 0 })).toBeNull();
  });
});

describe('the way to the browser', () => {
  const LEVEL = 'https://matpilot.org/learn/moves-1';
  const SHARED = 'https://matpilot.org/blocks#share=1.abc_-.z';

  it('is LINE’s own parameter in LINE, before a shared program', () => {
    for (const os of ['ios', 'android'] as const) {
      expect(wayOut({ app: 'line', os }, LEVEL)).toEqual({
        kind: 'link',
        href: `${LEVEL}?openExternalBrowser=1`,
      });
    }
    expect(wayOut({ app: 'line', os: 'ios' }, SHARED)).toEqual({
      kind: 'link',
      href: 'https://matpilot.org/blocks?openExternalBrowser=1#share=1.abc_-.z',
    });
  });

  it('is the next way where LINE’s parameter was there and the page is still in LINE', () => {
    const asked = `${LEVEL}?openExternalBrowser=1`;
    expect(wayOut({ app: 'line', os: 'ios' }, asked)).toEqual({ kind: 'menu' });
    expect(wayOut({ app: 'line', os: 'android' }, asked)).toEqual({
      kind: 'link',
      href: 'intent://matpilot.org/learn/moves-1#Intent;scheme=https;end',
    });
  });

  it('is an intent link on Android, with a shared program whole', () => {
    expect(wayOut({ app: 'facebook', os: 'android' }, SHARED)).toEqual({
      kind: 'link',
      href: 'intent://matpilot.org/blocks#share=1.abc_-.z#Intent;scheme=https;end',
    });
    expect(
      wayOut({ app: 'other', os: 'android' }, 'https://matpilot.org/learn/play?level=a1'),
    ).toEqual({
      kind: 'link',
      href: 'intent://matpilot.org/learn/play?level=a1#Intent;scheme=https;end',
    });
  });

  it('is the app’s own menu on an iPhone, where Apple documents no way', () => {
    for (const app of ['facebook', 'messenger', 'instagram', 'tiktok', 'other'] as const) {
      expect(wayOut({ app, os: 'ios' }, LEVEL)).toEqual({ kind: 'menu' });
    }
  });

  it('opens the address without LINE’s parameter, and with the program the link brought', () => {
    expect(plainAddress(`${LEVEL}?openExternalBrowser=1`)).toBe(LEVEL);
    expect(plainAddress('https://matpilot.org/learn/play?level=a1&openExternalBrowser=1')).toBe(
      'https://matpilot.org/learn/play?level=a1',
    );
    expect(addressToOpen('https://matpilot.org/blocks', SHARED)).toBe(SHARED);
    expect(addressToOpen(LEVEL, SHARED)).toBe(LEVEL);
    expect(addressToOpen('https://matpilot.org/blocks#share=1.new.z', SHARED)).toBe(
      'https://matpilot.org/blocks#share=1.new.z',
    );
  });
});

describe('where and when it is told', () => {
  it('is told on Learn, its levels and the Blocks page only', () => {
    expect(keptOn('/learn')).toBe('stars');
    expect(keptOn('/learn/moves-1')).toBe('stars');
    expect(keptOn('/learn/projects/two-plans')).toBe('stars');
    expect(keptOn('/learn/make')).toBe('work');
    expect(keptOn('/learn/play')).toBe('work');
    expect(keptOn('/blocks')).toBe('work');
    for (const path of ['/', '/docs', '/robot', '/mats', '/videos', '/program', '/learning']) {
      expect(keptOn(path)).toBeNull();
      expect(tellsOn(path, null)).toBe(false);
    }
  });

  it('is told once: on the first page, until it is put away, and on no other', () => {
    expect(tellsOn('/learn/moves-1', null)).toBe(true);
    expect(tellsOn('/learn/moves-1', '/learn/moves-1')).toBe(true);
    expect(tellsOn('/learn', '/learn/moves-1')).toBe(false);
    expect(tellsOn('/learn/moves-1', PUT_AWAY)).toBe(false);
  });
});
