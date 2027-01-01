import { describe, expect, it } from 'vitest';
import type { OfflineView } from './client';
import type { WorkerStatus } from './protocol';
import { offlineBadge, percentSaved } from './words';

const copy = (state: WorkerStatus['state'], bytesDone = 0): WorkerStatus => ({
  type: 'status',
  version: 'v1',
  state,
  filesDone: 0,
  filesTotal: 10,
  bytesDone,
  bytesTotal: 1000,
  built: null,
  error: null,
});

const view = (change: Partial<OfflineView> = {}): OfflineView => ({
  support: 'yes',
  copy: copy('off'),
  next: null,
  updateReady: false,
  updatedElsewhere: false,
  updateDismissed: false,
  updatingByItself: false,
  updateMode: 'ask',
  canInstall: false,
  installed: false,
  online: true,
  persisted: null,
  ...change,
});

describe('offlineBadge', () => {
  it('is hidden where there is no service worker, and before the page starts', () => {
    expect(offlineBadge(null)).toBeNull();
    expect(offlineBadge(view({ support: 'no' }))).toBeNull();
  });

  it('says Install, then how far saving is, then that it works offline', () => {
    expect(offlineBadge(view())?.label).toBe('Install');
    const insecure = offlineBadge(view({ support: 'insecure', copy: null }));
    expect(insecure?.kind).toBe('install');
    expect(insecure?.long).toContain('cannot be installed or kept');
    expect(offlineBadge(view({ copy: copy('saving', 456) }))?.label).toBe('Saving 45%');
    expect(offlineBadge(view({ copy: copy('ready', 1000) }))?.label).toBe('Offline ready');
  });

  it('puts a new version first, then no internet', () => {
    expect(offlineBadge(view({ updateReady: true, online: false }))?.kind).toBe('update');
    expect(offlineBadge(view({ updatedElsewhere: true }))?.kind).toBe('update');
    const offline = offlineBadge(view({ online: false, copy: copy('ready') }));
    expect(offline?.kind).toBe('no-internet');
    expect(offline?.long).toContain('works from the copy');
    expect(offlineBadge(view({ online: false }))?.long).toContain('not kept on this device');
  });

  it('counts saved bytes as a whole percent, never over 100', () => {
    expect(percentSaved(copy('saving', 999))).toBe(99);
    expect(percentSaved({ ...copy('saving', 5), bytesTotal: 0 })).toBe(0);
    expect(percentSaved(copy('ready', 2000))).toBe(100);
  });
});
