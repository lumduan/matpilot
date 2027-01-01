/**
 * What the top bar's offline button says (ADR 0024): one word or two for the bar, and a sentence
 * for its title and screen readers. `label` and `long` are the English; `words` says them in the
 * language shown (ADR 0029).
 */
import { english, phrase, type Phrase } from '../i18n/phrase';
import type { OfflineView } from './client';
import type { WorkerStatus } from './protocol';

export type OfflineBadgeKind = 'update' | 'no-internet' | 'saving' | 'ready' | 'install';

export interface OfflineBadge {
  readonly kind: OfflineBadgeKind;
  readonly label: string;
  readonly long: string;
  readonly words: { readonly label: Phrase; readonly long: Phrase };
}

function badge(kind: OfflineBadgeKind, label: Phrase, long: Phrase): OfflineBadge {
  return { kind, label: english(label), long: english(long), words: { label, long } };
}

/** How far a copy has been saved, 0 to 100, by bytes. */
export function percentSaved(status: WorkerStatus): number {
  if (status.bytesTotal <= 0) return 0;
  return Math.min(100, Math.floor((status.bytesDone / status.bytesTotal) * 100));
}

/** The button's state, or null when it is not shown (no service worker in this browser). */
export function offlineBadge(view: OfflineView | null): OfflineBadge | null {
  if (view === null || view.support === 'no') return null;
  if (view.updateReady || view.updatedElsewhere) {
    return badge('update', phrase('offline.update'), phrase('offline.updateLong'));
  }
  const copy = view.copy;
  if (!view.online) {
    return badge(
      'no-internet',
      phrase('offline.noInternet'),
      phrase(copy?.state === 'ready' ? 'offline.noInternetCopy' : 'offline.noInternetNoCopy'),
    );
  }
  if (copy?.state === 'saving') {
    const percent = percentSaved(copy);
    return badge(
      'saving',
      phrase('offline.saving', { percent }),
      phrase('offline.savingLong', { percent }),
    );
  }
  if (copy?.state === 'ready') {
    return badge('ready', phrase('offline.ready'), phrase('offline.readyLong'));
  }
  // At a plain http:// address the button only opens the dialog, which says why (ADR 0057).
  const long = view.support === 'insecure' ? 'offline.insecureLong' : 'offline.installLong';
  return badge('install', phrase('offline.install'), phrase(long));
}
