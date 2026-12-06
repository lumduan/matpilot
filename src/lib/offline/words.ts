/**
 * What the top bar's offline button says (ADR 0024): one word or two for the bar, and a sentence
 * for its title and screen readers.
 */
import type { OfflineView } from './client';
import type { WorkerStatus } from './protocol';

export type OfflineBadgeKind = 'update' | 'no-internet' | 'saving' | 'ready' | 'install';

export interface OfflineBadge {
  readonly kind: OfflineBadgeKind;
  readonly label: string;
  readonly long: string;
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
    return { kind: 'update', label: 'Update', long: 'A new version of MatPilot is ready' };
  }
  const copy = view.copy;
  if (!view.online) {
    return {
      kind: 'no-internet',
      label: 'No internet',
      long:
        copy?.state === 'ready'
          ? 'No internet: MatPilot works from the copy on this device'
          : 'No internet, and MatPilot is not kept on this device',
    };
  }
  if (copy?.state === 'saving') {
    const percent = percentSaved(copy);
    return {
      kind: 'saving',
      label: `Saving ${percent}%`,
      long: `Keeping MatPilot on this device: ${percent}% saved`,
    };
  }
  if (copy?.state === 'ready') {
    return {
      kind: 'ready',
      label: 'Offline ready',
      long: 'MatPilot works on this device without the internet',
    };
  }
  return {
    kind: 'install',
    label: 'Install',
    long: 'Install MatPilot, or keep it on this device for use without the internet',
  };
}
