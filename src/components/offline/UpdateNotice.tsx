'use client';

import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useWords } from '@/hooks/useLocale';
import { useRenewed } from '@/hooks/useRenewed';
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
  const words = useWords();
  if (view.updatingByItself) {
    return (
      <OverThePage>
        <div className="update-notice" role="status" data-testid="update-notice">
          <p className="update-notice-text">
            <strong>{words('offline.updating')}</strong>
          </p>
        </div>
      </OverThePage>
    );
  }
  const waiting = view.updateReady || view.updatedElsewhere;
  if (!waiting || view.updateDismissed) return null;
  return (
    <NewVersion
      text={view.updateReady ? words('offline.noticeReload') : words('offline.noticeElsewhere')}
      onReload={() => (view.updateReady ? client.applyUpdate() : globalThis.location.reload())}
      onLater={() => client.dismissUpdate()}
    />
  );
}

/**
 * The same notice where the page keeps no copy: the site was renewed while the page stood open, and
 * a part of it that a press asked for is gone (ADR 0024, D12).
 */
export function RenewedNotice() {
  const { renewed, later } = useRenewed();
  const words = useWords();
  if (!renewed) return null;
  return (
    <NewVersion
      text={words('offline.noticeReload')}
      onReload={() => globalThis.location.reload()}
      onLater={later}
    />
  );
}

function NewVersion({
  text,
  onReload,
  onLater,
}: {
  readonly text: string;
  readonly onReload: () => void;
  readonly onLater: () => void;
}) {
  const words = useWords();
  return (
    <OverThePage>
      <div className="update-notice" role="status" data-testid="update-notice">
        <p className="update-notice-text">
          <strong>{words('offline.notice')}</strong> {text}
        </p>
        <div className="update-notice-actions">
          <button
            type="button"
            className="button button-primary"
            data-testid="update-notice-reload"
            onClick={onReload}
          >
            {words('offline.reloadNow')}
          </button>
          <button
            type="button"
            className="button"
            data-testid="update-notice-later"
            onClick={onLater}
          >
            {words('offline.later')}
          </button>
        </div>
      </div>
    </OverThePage>
  );
}
