'use client';

import { useSyncExternalStore } from 'react';
import { offlineClient, type OfflineClient, type OfflineView } from '@/lib/offline/client';

export interface OfflineState {
  /** null on the server's render and while the page hydrates. */
  readonly view: OfflineView | null;
  readonly client: OfflineClient | null;
}

const subscribe = (changed: () => void) => offlineClient().subscribe(changed);
const inBrowser = () => offlineClient().current;
const onServer = () => null;

/** MatPilot without the internet and as an app (ADR 0024): the page's one offline client. */
export function useOffline(): OfflineState {
  const view = useSyncExternalStore(subscribe, inBrowser, onServer);
  return { view, client: view === null ? null : offlineClient() };
}
