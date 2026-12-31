import { progressKey } from '@/lib/learn/learners';
import { NO_PROGRESS, readProgress, type Progress } from '@/lib/learn/progress';

/** A learner's progress as this browser keeps it now, outside the page's own state. */
export function storedProgress(id: string): Progress {
  try {
    const saved = window.localStorage.getItem(progressKey(id));
    return saved === null ? NO_PROGRESS : readProgress(JSON.parse(saved));
  } catch {
    return NO_PROGRESS;
  }
}

/**
 * The Learn map reads a learner's progress again after it was written past it (a restore, stars from
 * a link): a tab hears no storage event of its own.
 */
export const progressChanged = (id: string): void => {
  window.dispatchEvent(new StorageEvent('storage', { key: progressKey(id) }));
};
