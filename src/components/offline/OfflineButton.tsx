'use client';

import { useState } from 'react';
import { useWords } from '@/hooks/useLocale';
import { useOffline } from '@/hooks/useOffline';
import { sayPhrase } from '@/lib/i18n/phrase';
import { offlineBadge, type OfflineBadgeKind } from '@/lib/offline/words';
import { OfflineDialog } from './OfflineDialog';
import { UpdateNotice } from './UpdateNotice';

/**
 * The top bar's button for MatPilot on this device (ADR 0024): Install, Saving 40%, Offline
 * ready, No internet or Update, the dialog behind it, and the notice of a new version (ADR 0024,
 * D10). Not shown where the browser has no
 * service worker, nor in development.
 */
export function OfflineButton() {
  const { view, client } = useOffline();
  const words = useWords();
  const [open, setOpen] = useState(false);
  const badge = offlineBadge(view);
  if (badge === null || view === null || client === null) return null;
  const long = sayPhrase(words, badge.words.long);
  return (
    <>
      <button
        type="button"
        className="offline-button"
        data-kind={badge.kind}
        data-testid="offline-button"
        title={long}
        aria-label={long}
        onClick={() => {
          void client.refresh();
          setOpen(true);
        }}
      >
        <OfflineIcon kind={badge.kind} />
        <span className="offline-button-label">{sayPhrase(words, badge.words.label)}</span>
      </button>
      {open && <OfflineDialog view={view} client={client} onClose={() => setOpen(false)} />}
      {!open && <UpdateNotice view={view} client={client} />}
    </>
  );
}

function OfflineIcon({ kind }: { kind: OfflineBadgeKind }) {
  const path = {
    // A screen with an arrow into it: not the Save button's arrow onto a line.
    install:
      'M3.5 2.5h9a1 1 0 0 1 1 1v6.5a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1V3.5a1 1 0 0 1 1-1zM6 13.5h4M8 4.3v4M6.3 6.8 8 8.5l1.7-1.7',
    saving:
      'M3.5 2.5h9a1 1 0 0 1 1 1v6.5a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1V3.5a1 1 0 0 1 1-1zM6 13.5h4M8 4.3v4M6.3 6.8 8 8.5l1.7-1.7',
    ready: 'M3.2 8.4 6.4 11.5 12.8 4.8',
    update: 'M12.6 6.2A4.8 4.8 0 1 0 12.8 9.5M12.8 3v3.3H9.5',
    'no-internet':
      'M2.5 6.2a8 8 0 0 1 11 0M4.6 8.6a5 5 0 0 1 6.8 0M7 11a1.6 1.6 0 0 1 2 0M2.5 2.5l11 11',
  }[kind];
  return (
    <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true" focusable="false">
      <path
        d={path}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
