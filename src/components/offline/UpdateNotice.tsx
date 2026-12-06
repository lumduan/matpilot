'use client';

import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { OfflineClient, OfflineView } from '@/lib/offline/client';

/** Drawn in the page's body, outside the top bar, so nothing in the bar can place or clip it. */
function OverThePage({ children }: { children: ReactNode }) {
  return typeof document === 'undefined' ? null : createPortal(children, document.body);
}

/**
 * The notice that a new version of MatPilot is ready (ADR 0024, D10): over the page, on every
 * page, until Reload now or Later. While MatPilot switches by itself as it opens, it says so.
 */
export function UpdateNotice({
  view,
  client,
}: {
  readonly view: OfflineView;
  readonly client: OfflineClient;
}) {
  if (view.updatingByItself) {
    return (
      <OverThePage>
        <div className="update-notice" role="status" data-testid="update-notice">
          <p className="update-notice-text">
            <strong>Updating MatPilot to the new version…</strong>
          </p>
        </div>
      </OverThePage>
    );
  }
  const waiting = view.updateReady || view.updatedElsewhere;
  if (!waiting || view.updateDismissed) return null;
  return (
    <OverThePage>
      <div className="update-notice" role="status" data-testid="update-notice">
        <p className="update-notice-text">
          <strong>A new version of MatPilot is ready.</strong>{' '}
          {view.updateReady
            ? 'Reload when it suits you: stop a program running on the hub first.'
            : 'Another window switched to it; this page is still the older one.'}
        </p>
        <div className="update-notice-actions">
          <button
            type="button"
            className="button button-primary"
            data-testid="update-notice-reload"
            onClick={() => (view.updateReady ? client.applyUpdate() : globalThis.location.reload())}
          >
            Reload now
          </button>
          <button
            type="button"
            className="button"
            data-testid="update-notice-later"
            onClick={() => client.dismissUpdate()}
          >
            Later
          </button>
        </div>
      </div>
    </OverThePage>
  );
}
