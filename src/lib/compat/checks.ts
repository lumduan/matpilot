/**
 * Pure evaluation of the browser compatibility checks. No globals are read here; see
 * src/lib/compat/environment.ts for collecting the inputs from the real browser.
 */

import { english, phrase, type Phrase } from '../i18n/phrase';
import type { WordKey } from '../i18n/words';
import { assessPlatform, platformWords, type PlatformInfo } from './platform';

export type CheckId =
  'secure-context' | 'web-bluetooth-api' | 'bluetooth-availability' | 'platform';

/**
 * - `pass` / `fail`: a required check.
 * - `skipped`: a required check that could not run because an earlier one failed.
 * - `info`: informational only; never blocks the app.
 */
export type CheckStatus = 'pass' | 'fail' | 'skipped' | 'info';

export interface CheckResult {
  readonly id: CheckId;
  /** In English, as are the hardware test's records of it; `words` is any language (ADR 0029). */
  readonly title: string;
  readonly status: CheckStatus;
  readonly explanation: string;
  readonly words: { readonly title: Phrase; readonly explanation: Phrase };
}

/** Each check's title, a key of the word tables. */
export const CHECK_TITLES: Readonly<Record<CheckId, WordKey>> = {
  'secure-context': 'compat.secure.title',
  'web-bluetooth-api': 'compat.api.title',
  'bluetooth-availability': 'compat.adapter.title',
  platform: 'compat.platform.title',
};

function check(id: CheckId, status: CheckStatus, explanation: Phrase): CheckResult {
  const title = phrase(CHECK_TITLES[id]);
  return {
    id,
    title: english(title),
    status,
    explanation: english(explanation),
    words: { title, explanation },
  };
}

export type AvailabilityResult =
  /** `getAvailability()` resolved `true`. */
  | { readonly kind: 'available' }
  /** `getAvailability()` resolved `false`. */
  | { readonly kind: 'unavailable' }
  /** Not called because `navigator.bluetooth` does not exist. */
  | { readonly kind: 'not-run' }
  /** `navigator.bluetooth` exists but has no `getAvailability()` method. */
  | { readonly kind: 'method-missing' }
  /** `getAvailability()` rejected or did not settle in time. */
  | { readonly kind: 'error'; readonly message: string };

export interface CompatibilityEnvironment {
  readonly isSecureContext: boolean;
  readonly hasWebBluetooth: boolean;
  readonly availability: AvailabilityResult;
  readonly platform: PlatformInfo;
  /** The page is open inside another app (./in-app.ts), whose browser has no Web Bluetooth. */
  readonly inApp?: boolean;
}

export interface CompatibilityReport {
  readonly checks: readonly CheckResult[];
  /** True only when every required check passed. Gates the "Connect to hub" button. */
  readonly ready: boolean;
}

export function evaluateCompatibility(env: CompatibilityEnvironment): CompatibilityReport {
  const checks: CheckResult[] = [
    checkSecureContext(env.isSecureContext),
    checkWebBluetoothApi(env.hasWebBluetooth, env.isSecureContext),
    checkAvailability(env.availability),
    checkPlatform(env.platform, env.inApp === true),
  ];
  const ready = checks.every((check) => check.status === 'pass' || check.status === 'info');
  return { checks, ready };
}

function checkSecureContext(isSecureContext: boolean): CheckResult {
  return isSecureContext
    ? check('secure-context', 'pass', phrase('compat.secure.pass'))
    : check('secure-context', 'fail', phrase('compat.secure.fail'));
}

function checkWebBluetoothApi(hasWebBluetooth: boolean, isSecureContext: boolean): CheckResult {
  if (hasWebBluetooth) return check('web-bluetooth-api', 'pass', phrase('compat.api.pass'));
  return check(
    'web-bluetooth-api',
    'fail',
    phrase(isSecureContext ? 'compat.api.fail' : 'compat.api.insecure'),
  );
}

function checkAvailability(availability: AvailabilityResult): CheckResult {
  const id = 'bluetooth-availability';
  switch (availability.kind) {
    case 'available':
      return check(id, 'pass', phrase('compat.adapter.pass'));
    case 'unavailable':
      return check(id, 'fail', phrase('compat.adapter.fail'));
    case 'not-run':
      return check(id, 'skipped', phrase('compat.adapter.skipped'));
    case 'method-missing':
      return check(id, 'fail', phrase('compat.adapter.noMethod'));
    case 'error':
      return check(id, 'fail', phrase('compat.adapter.error', { message: availability.message }));
  }
}

function checkPlatform(platform: PlatformInfo, inApp: boolean): CheckResult {
  // Android's WebView calls itself Chrome, but has no Web Bluetooth:
  // https://github.com/mdn/browser-compat-data/blob/ce49519efbe89cd13594acc5bef59bec2e48a550/api/Bluetooth.json
  const reason =
    inApp && platform.os === 'Android'
      ? phrase('compat.reason.inApp')
      : assessPlatform(platform).words;
  return check(
    'platform',
    'info',
    phrase('compat.platform.detected', {
      platform: platformWords(platform),
      reason,
    }),
  );
}
