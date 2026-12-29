/**
 * Whether the page is open inside another app: LINE, Facebook, Messenger, Instagram, TikTok and
 * others open a link in a small browser of their own. There a child's stars stay in that app, a
 * file cannot be saved and no hub connects (docs/compatibility.md, "Opened inside another app",
 * with every source). This file says which app it is and which documented way leads out of it
 * (ADR 0049). It never sends anybody anywhere by itself.
 *
 * The marks, from user agents collected on phones: inapp-spy's tests
 * (https://github.com/shalanah/inapp-spy/blob/bd32bfd9291c083b7c41b3c09dc8b1c33b5f0b7e/src/tests/mobile.ts
 * and src/regexAppName.ts beside it), and strings collected in October 2026
 * (https://hackernoon.com/how-to-detect-instagram-facebook-and-tiktok-in-app-browsers), which also
 * says that Facebook on Android no longer sends WebView's own `wv`.
 */

export type InAppName =
  'line' | 'facebook' | 'messenger' | 'instagram' | 'tiktok' | /** Some other app. */ 'other';

export interface InApp {
  readonly app: InAppName;
  readonly os: 'android' | 'ios' | 'other';
}

export interface InAppInput {
  readonly userAgent?: string;
  /** iPadOS may say it is a Mac: a Mac has no touch screen. */
  readonly maxTouchPoints?: number;
  /** MatPilot installed on the home screen, which on an iPhone has no `Safari/` mark either. */
  readonly standalone?: boolean;
}

/** Order matters: Messenger's user agent has Facebook's marks too. */
const APPS: ReadonlyArray<readonly [RegExp, InAppName]> = [
  [/\bLine\/\d/, 'line'],
  [/\bFBAN\/Messenger|\bFB_IAB\/(?:MESSENGER|Orca)/i, 'messenger'],
  [/\bInstagram\b/, 'instagram'],
  [/\bFBA[NV]\/|\bFB_IAB\//, 'facebook'],
  [/\bmusical_ly|\btrill_|\bBytedanceWebview\b/, 'tiktok'],
  // Threads, X, WeChat, Snapchat, LinkedIn, Google's own app on an iPhone, WhatsApp, Reddit.
  [
    /\bBarcelona\b|\bTwitter\b|\bMicroMessenger\/|\bSnapchat\b|\bLinkedInApp\b|\bGSA\/|\bWAiOS\/|\bWA4A\/|\bReddit\//,
    'other',
  ],
  // Any other app on Android's WebView, which marks itself so unless the app says otherwise:
  // https://android-developers.googleblog.com/2024/12/user-agent-reduction-on-android-webview.html
  [/\bAndroid\b.*; wv\)/, 'other'],
];

/** The app whose own browser shows this page, or null in a browser (and in MatPilot installed). */
export function detectInApp(input: InAppInput): InApp | null {
  const ua = input.userAgent ?? '';
  if (input.standalone) return null;
  const apple =
    /\b(?:iPhone|iPad|iPod)\b/.test(ua) ||
    (/\bMacintosh\b/.test(ua) && (input.maxTouchPoints ?? 0) > 1);
  const os = apple ? 'ios' : /\bAndroid\b/.test(ua) ? 'android' : 'other';
  const found = APPS.find(([mark]) => mark.test(ua));
  if (found) return { app: found[1], os };
  // Every browser on an iPhone has `Safari/` in its user agent; an app's own web view has not,
  // unless the app adds it.
  if (apple && /\bAppleWebKit\//.test(ua) && !/\bSafari\//.test(ua)) return { app: 'other', os };
  return null;
}

interface PageGlobals {
  readonly navigator?: {
    readonly userAgent?: string;
    readonly maxTouchPoints?: number;
    /** Safari's own: the page runs from the home screen. */
    readonly standalone?: boolean;
  };
  readonly matchMedia?: (query: string) => { readonly matches: boolean };
}

/** The app this page is open in, or null. */
export function inAppHere(globals: PageGlobals = globalThis as PageGlobals): InApp | null {
  const nav = globals.navigator;
  if (!nav) return null;
  return detectInApp({
    userAgent: nav.userAgent,
    maxTouchPoints: nav.maxTouchPoints,
    standalone:
      nav.standalone === true ||
      globals.matchMedia?.('(display-mode: standalone)').matches === true,
  });
}

/**
 * LINE's own query parameter: "Opens target URL, in an external browser."
 * https://developers.line.biz/en/docs/line-login/using-line-url-scheme/#opening-url-in-external-browser
 * Nothing on the site reads it.
 */
export const LINE_PARAMETER = 'openExternalBrowser';

/** How a person gets from the app to their browser: a link that does it, or the app's own menu. */
export type WayOut = { readonly kind: 'link'; readonly href: string } | { readonly kind: 'menu' };

/**
 * The documented way out for this app, or its menu where there is none (ADR 0049 D2):
 * - LINE: its parameter, on Android and iPhone. An address that has it already did not leave;
 * - Android: an `intent:` link with no app named, which Android gives to the phone's own browser
 *   (https://developer.chrome.com/docs/android/intents; what the apps do with it is tested in
 *   https://github.com/shalanah/inapp-debugger/blob/3ba5e29b2b16ff8d6520ffbf202b980a6bccfefa/README.md:
 *   it works in Facebook, Messenger, Instagram and LINE, not always in TikTok);
 * - iPhone: Apple documents none, so the app's own menu.
 */
export function wayOut(inApp: InApp, address: string): WayOut {
  const url = new URL(address);
  if (inApp.app === 'line' && !url.searchParams.has(LINE_PARAMETER)) {
    url.searchParams.set(LINE_PARAMETER, '1');
    return { kind: 'link', href: url.href };
  }
  if (inApp.os === 'android') return { kind: 'link', href: intentLink(plainAddress(address)) };
  return { kind: 'menu' };
}

/**
 * The same address for Android to open. What comes before the last `#` is the address, so one with
 * a `#` of its own (a shared program, ADR 0042) stays whole:
 * https://github.com/aosp-mirror/platform_frameworks_base/blob/82ada6503a81af7eeed2924a2d2d942375f6c8c2/core/java/android/content/Intent.java#L8219-L8245
 */
function intentLink(address: string): string {
  const { protocol, host, pathname, search, hash } = new URL(address);
  return `intent://${host}${pathname}${search}${hash}#Intent;scheme=${protocol.slice(0, -1)};end`;
}

/** The address without LINE's parameter: to copy, and to open elsewhere. */
export function plainAddress(address: string): string {
  const url = new URL(address);
  url.searchParams.delete(LINE_PARAMETER);
  return url.href;
}

/**
 * The address to open in the browser: this page's. The Blocks page takes a shared program out of
 * its address once it was opened or put away (ADR 0042); it is put back here, so the program the
 * link brought comes along.
 */
export function addressToOpen(now: string, arrived: string): string {
  const here = new URL(now);
  const first = new URL(arrived);
  if (here.hash === '' && here.pathname === first.pathname) here.hash = first.hash;
  return here.href;
}

/** What a page keeps in this app, as the notice names it; null on a page with no notice. */
export function keptOn(path: string): 'stars' | 'work' | null {
  if (path === '/blocks' || /^\/learn\/(?:make|play)$/.test(path)) return 'work';
  return path === '/learn' || path.startsWith('/learn/') ? 'stars' : null;
}

/** The notice was put away on this device. */
export const PUT_AWAY = 'away';

/**
 * Whether the notice shows on this page. It is told once on a device: on the first page that has
 * it, until it is put away, and on no other. `told` is what this device keeps: that page's path,
 * `PUT_AWAY`, or null before it was told.
 */
export function tellsOn(path: string, told: string | null): boolean {
  return keptOn(path) !== null && (told === null || told === path);
}
