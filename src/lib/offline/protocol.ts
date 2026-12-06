/**
 * What the page and the service worker say to each other (ADR 0024). Imports nothing, like
 * files.ts, because the service worker's bundle uses it too.
 */

/** The page asks a worker. */
export type ToWorker =
  /** Report your status (to the asker). */
  | { readonly type: 'status' }
  /** Keep the offline copy on this device, or go on keeping it where it stopped. */
  | { readonly type: 'keep' }
  /** Remove the offline copy. */
  | { readonly type: 'remove' }
  /** Take over now: the new version was asked for (only a waiting worker does it). */
  | { readonly type: 'take-over' };

export type CopyState =
  /** No copy is wanted on this device. */
  | 'off'
  /** Files are being saved. */
  | 'saving'
  /** Every file is saved and checked: the site works without the internet. */
  | 'ready'
  /** Wanted, but not finished and not being saved now (the worker was restarted, or paused). */
  | 'paused'
  /** Saving stopped (no internet, the site changed, no space); `error` says which. */
  | 'stopped';

export type StopReason = 'network' | 'changed' | 'space' | 'other';

/** A worker's report: always the whole state, never a change. */
export interface WorkerStatus {
  readonly type: 'status';
  /** The build this worker belongs to (offline-files.json's version). */
  readonly version: string;
  readonly state: CopyState;
  readonly filesDone: number;
  readonly filesTotal: number;
  readonly bytesDone: number;
  readonly bytesTotal: number;
  /** When the build was made (ISO), once the worker has read its list. */
  readonly built: string | null;
  readonly error: StopReason | null;
}

export function isWorkerStatus(value: unknown): value is WorkerStatus {
  return (
    typeof value === 'object' &&
    value !== null &&
    (value as { type?: unknown }).type === 'status' &&
    typeof (value as { version?: unknown }).version === 'string' &&
    typeof (value as { state?: unknown }).state === 'string'
  );
}

export function isToWorker(value: unknown): value is ToWorker {
  const type =
    typeof value === 'object' && value !== null ? (value as { type?: unknown }).type : null;
  return type === 'status' || type === 'keep' || type === 'remove' || type === 'take-over';
}
