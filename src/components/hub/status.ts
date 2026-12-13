import type { ProbeError } from '@/lib/ble/errors';
import type { ConnectionSnapshot } from '@/lib/ble/hub-connection';
import { sayPhrase } from '@/lib/i18n/phrase';
import { wordsFor, type Words } from '@/lib/i18n/words';

/** English, for a caller that does not pass the words of the language shown. */
const ENGLISH = wordsFor('en');

/** An error's title and message in the language of `words` (ADR 0029). */
export function errorWords(
  error: ProbeError,
  words: Words,
): { readonly title: string; readonly message: string } {
  return error.words
    ? { title: sayPhrase(words, error.words.title), message: sayPhrase(words, error.words.message) }
    : { title: error.title, message: error.message };
}

/** The hub's link in a line; in the language of `words` (from `useWords()`), English by default. */
export function linkSummary(snapshot: ConnectionSnapshot, words: Words = ENGLISH): string {
  const { link } = snapshot;
  switch (link.status) {
    case 'idle':
      return words('hub.link.idle');
    case 'requesting':
      return words('hub.link.requesting');
    case 'no-device-selected':
      return words('hub.link.noneSelected');
    case 'connecting':
      return words('hub.link.connecting', { name: link.deviceName ?? words('hub.theHub') });
    case 'ready':
      return words(link.hub.via === 'usb' ? 'hub.link.readyUsb' : 'hub.link.ready', {
        name: link.hub.name ?? words('hub.theHub'),
        version: link.hub.firmwareRevision,
      });
    case 'disconnected':
      return words(link.reason === 'lost' ? 'hub.link.lost' : 'hub.link.disconnected');
    case 'error':
      return words('hub.link.error', errorWords(link.error, words));
  }
}

/** What the program is doing, or null; in the language of `words`, English by default. */
export function programSummary(
  snapshot: ConnectionSnapshot,
  compiling: boolean,
  words: Words = ENGLISH,
): string | null {
  if (compiling) return words('hub.program.compiling');
  const { program } = snapshot;
  switch (program.phase) {
    case 'uploading':
      return words('hub.program.sending', {
        percent: Math.round((program.sent / Math.max(1, program.total)) * 100),
      });
    case 'starting':
      return words('hub.program.starting');
    case 'running':
      return words('hub.program.running');
    case 'stopping':
      return words('hub.program.stopping');
    case 'idle':
      return null;
  }
}
