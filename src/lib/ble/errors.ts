/**
 * Maps Web Bluetooth failures to user-facing states.
 *
 * Errors are matched by their `name` (a DOMException name per the Web Bluetooth
 * specification, https://webbluetoothcg.github.io/web-bluetooth/), not by `instanceof`, so
 * the mapping works for any thrown object.
 *
 * Their words are keys of the word tables (ADR 0029): `title` and `message` are the English, and
 * `words` lets the page say them in the language shown.
 */
import { plainAddress } from '../compat/address';
import { english, phrase, type Phrase } from '../i18n/phrase';
import type { WordKey } from '../i18n/words';

export type ProbeErrorKind =
  | 'api-unavailable'
  | 'bluetooth-unavailable'
  | 'blocked'
  | 'connect-failed'
  | 'read-failed'
  | 'unsupported-firmware'
  | 'unexpected';

export interface ProbeError {
  readonly kind: ProbeErrorKind;
  readonly title: string;
  readonly message: string;
  /** Technical detail ("NetworkError: ...") for bug reports, or `null`. */
  readonly detail: string | null;
  /** The title and message in any language; absent on an error made elsewhere (a test's). */
  readonly words?: { readonly title: Phrase; readonly message: Phrase };
}

/** An error whose title and message are keys of the word tables. */
export function probeError(
  kind: ProbeErrorKind,
  title: WordKey,
  message: Phrase,
  detail: string | null,
): ProbeError {
  const words = { title: phrase(title), message };
  return { kind, title: english(words.title), message: english(message), detail, words };
}

export type RequestDeviceOutcome =
  { readonly kind: 'cancelled' } | { readonly kind: 'error'; readonly error: ProbeError };

/** Which GATT step was running when an error happened. */
export type GattStage =
  | 'connect'
  | 'read-firmware-revision'
  | 'read-software-revision'
  | 'read-capabilities'
  | 'start-notifications';

const STAGE_SUBJECT: Record<Exclude<GattStage, 'connect'>, WordKey> = {
  'read-firmware-revision': 'hub.error.what.firmware',
  'read-software-revision': 'hub.error.what.protocol',
  'read-capabilities': 'hub.error.what.capabilities',
  'start-notifications': 'hub.error.what.notifications',
};

export function errorName(error: unknown): string | null {
  if (typeof error === 'object' && error !== null && 'name' in error) {
    const { name } = error as { name: unknown };
    return typeof name === 'string' ? name : null;
  }
  return null;
}

export function errorMessage(error: unknown): string {
  if (typeof error === 'object' && error !== null && 'message' in error) {
    const { message } = error as { message: unknown };
    if (typeof message === 'string') return message;
  }
  return String(error);
}

export function errorDetail(error: unknown): string {
  const name = errorName(error);
  const message = errorMessage(error);
  return name && message ? `${name}: ${message}` : name || message;
}

/**
 * Shown when `navigator.bluetooth` is missing at the moment the user clicks Connect: because of the
 * page's address, where a computer in the room gives MatPilot over http:// (ADR 0057), or because of
 * the browser.
 */
export function apiUnavailableError(byAddress: boolean = plainAddress()): ProbeError {
  if (byAddress) {
    return probeError('api-unavailable', 'address.hub.title', phrase('address.hub'), null);
  }
  return probeError('api-unavailable', 'hub.error.noApi.title', phrase('hub.error.noApi'), null);
}

/**
 * Classifies a rejection from `navigator.bluetooth.requestDevice()`.
 *
 * The specification rejects with `NotFoundError` when the user closes the device picker
 * without choosing a device, so that is treated as a normal "no hub selected" outcome, not an
 * error. Chrome also uses `NotFoundError` when the Bluetooth adapter is missing or the API is
 * disabled; those are told apart by their message on a best-effort basis.
 */
export function classifyRequestDeviceError(error: unknown): RequestDeviceOutcome {
  const name = errorName(error);
  const detail = errorDetail(error);

  if (name === 'NotFoundError') {
    if (/adapter|disabled/i.test(errorMessage(error))) {
      return {
        kind: 'error',
        error: probeError(
          'bluetooth-unavailable',
          'hub.error.noBluetooth.title',
          phrase('hub.error.noBluetooth'),
          detail,
        ),
      };
    }
    return { kind: 'cancelled' };
  }

  if (name === 'SecurityError' || name === 'NotAllowedError') {
    return {
      kind: 'error',
      error: probeError('blocked', 'hub.error.blocked.title', phrase('hub.error.blocked'), detail),
    };
  }

  return {
    kind: 'error',
    error: probeError('unexpected', 'hub.error.picker.title', phrase('hub.error.picker'), detail),
  };
}

/** Describes a failure while connecting to the hub or reading its Device Information. */
export function describeGattError(error: unknown, stage: GattStage): ProbeError {
  const detail = errorDetail(error);
  if (stage === 'connect') {
    return probeError(
      'connect-failed',
      'hub.error.connect.title',
      phrase('hub.error.connect'),
      detail,
    );
  }
  const what = phrase(STAGE_SUBJECT[stage]);
  return probeError(
    'read-failed',
    'hub.error.read.title',
    errorName(error) === 'NotFoundError'
      ? phrase('hub.error.readMissing', { what })
      : phrase('hub.error.readFailed', { what }),
    detail,
  );
}

/** The hub runs Pybricks, but a version or feature MatPilot needs to run programs is missing. */
export function unsupportedFirmwareError(reason: Phrase): ProbeError {
  return probeError(
    'unsupported-firmware',
    'hub.error.firmware.title',
    phrase('hub.error.firmware', { reason }),
    null,
  );
}
