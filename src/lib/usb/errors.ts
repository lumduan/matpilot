/**
 * What went wrong connecting over USB, in the same shape as the Bluetooth errors
 * (../ble/errors.ts), so the page shows both the same way. Web Serial's error names are from the
 * WICG spec (commit 418b5afa699646664f1548161cf6deab43adb0db, index.bs): requestPort() rejects
 * with NotFoundError when no port was chosen and SecurityError when not allowed; open() rejects
 * with NetworkError when the port cannot be opened.
 */
import {
  errorDetail,
  errorName,
  probeError,
  type ProbeError,
  type RequestDeviceOutcome,
} from '../ble/errors';
import { plainAddress } from '../compat/address';
import { phrase } from '../i18n/phrase';
import { UsbCommandError, UsbTimeoutError } from './serial-link';

export function usbUnavailableError(byAddress: boolean = plainAddress()): ProbeError {
  if (byAddress) {
    return probeError('api-unavailable', 'address.hub.title', phrase('address.hub'), null);
  }
  return probeError('api-unavailable', 'hub.error.noUsb.title', phrase('hub.error.noUsb'), null);
}

export function classifyRequestPortError(error: unknown): RequestDeviceOutcome {
  const name = errorName(error);
  if (name === 'NotFoundError' || name === 'AbortError') return { kind: 'cancelled' };
  if (name === 'SecurityError' || name === 'NotAllowedError') {
    return {
      kind: 'error',
      error: probeError(
        'blocked',
        'hub.error.usbBlocked.title',
        phrase('hub.error.usbBlocked'),
        errorDetail(error),
      ),
    };
  }
  return {
    kind: 'error',
    error: probeError(
      'unexpected',
      'hub.error.portPicker.title',
      phrase('hub.error.portPicker'),
      errorDetail(error),
    ),
  };
}

/** A failure after the port was chosen: opening it, or the hub's first answers. */
export function describeUsbError(error: unknown): ProbeError {
  const detail = errorDetail(error);
  if (errorName(error) === 'NetworkError' || errorName(error) === 'InvalidStateError') {
    return probeError(
      'connect-failed',
      'hub.error.usbOpen.title',
      phrase('hub.error.usbOpen'),
      detail,
    );
  }
  if (error instanceof UsbTimeoutError || error instanceof UsbCommandError) {
    return probeError(
      'read-failed',
      'hub.error.usbSilent.title',
      phrase('hub.error.usbSilent'),
      detail,
    );
  }
  return probeError(
    'connect-failed',
    'hub.error.usbConnect.title',
    phrase('hub.error.usbConnect'),
    detail,
  );
}
