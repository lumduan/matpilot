/**
 * Asking the browser to keep this site's storage for good (ADR 0031, D3; ADR 0024 for the
 * offline copy): without it, a browser may clear what MatPilot keeps when the disk runs low, or,
 * like Safari, after days without a visit. Chrome answers by itself, from how much the site is
 * used; Firefox asks the person once and remembers the answer.
 *
 * Shared by the offline copy's "Keep on this device" (../offline/client.ts) and the first save of
 * a child's work on a page (./keep.ts).
 */

/** What this needs of `navigator.storage`. */
export type StorageAsker = Pick<StorageManager, 'persist' | 'persisted'>;

/**
 * True when the browser keeps the storage for good (already, or now that it was asked), false
 * when it said no, and null where it cannot be asked or the asking failed.
 */
export async function askToKeep(storage: StorageAsker | undefined): Promise<boolean | null> {
  if (storage === undefined || typeof storage.persist !== 'function') return null;
  try {
    if (typeof storage.persisted === 'function' && (await storage.persisted())) return true;
  } catch {
    // Asking whether it is kept failed: ask to keep it anyway.
  }
  try {
    return await storage.persist();
  } catch {
    return null;
  }
}
