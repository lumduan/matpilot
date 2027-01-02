/**
 * Keeping a child's work in this browser (ADR 0031, D2 and D3). The Blocks page's program, Learn
 * progress and the programs left in its levels, the learners, robots, mats, the Mats page's
 * paths and the Program & Monitor page's Python are kept in this browser's storage. A browser may refuse to keep them: its storage is
 * full, it is turned off, or the window is private. Before this, nothing said so and the work was
 * lost when the page closed. Now each place that keeps work tells this watch whether it was kept,
 * and one notice on the page says what was not, and what to do: save it as a file, or open
 * MatPilot in a normal window.
 *
 * The first save the person makes after using the page (a click or a key, not a save made as a
 * page opens) also asks the browser to keep the site's storage for good (./persist.ts), once a
 * page.
 */
import { askToKeep, type StorageAsker } from './persist';

/** The kinds of work kept in this browser, as the notice names them. */
export const KEPT_WORK = [
  'blocks',
  'progress',
  // The stars of a friend at the same computer (src/hooks/usePair.ts).
  'friend',
  'robots',
  'mats',
  'paths',
  'clips',
  'python',
] as const;
export type KeptWork = (typeof KEPT_WORK)[number];

export interface KeepEnv {
  /** `navigator.storage`, where the browser has it. */
  readonly storage: () => StorageAsker | undefined;
  /** Whether the person has used the page yet (`navigator.userActivation`; true where unknown). */
  readonly hasBeenActive: () => boolean;
}

/** What was not kept, for the notice, and asking the browser to keep the storage for good. */
export class KeepWatch {
  readonly #env: KeepEnv;
  /** Not kept, in the order it happened, and not yet put away by the person. */
  #shown: readonly KeptWork[] = [];
  /** Put away: said once on this page, so not said again for every change. */
  readonly #dismissed = new Set<KeptWork>();
  #asked: Promise<boolean | null> | null = null;
  readonly #listeners = new Set<() => void>();

  constructor(env: KeepEnv) {
    this.#env = env;
  }

  /** What the notice says was not kept (the same array until it changes). */
  get shown(): readonly KeptWork[] {
    return this.#shown;
  }

  /**
   * The browser's answer when it was asked to keep the storage for good, or null before it was
   * asked on this page.
   */
  get asked(): Promise<boolean | null> | null {
    return this.#asked;
  }

  /**
   * A save the browser kept. The work is no longer in the notice, and the first such save after
   * the person used the page asks the browser to keep the storage for good.
   */
  kept(work: KeptWork): void {
    if (this.#shown.includes(work)) this.#set(this.#shown.filter((each) => each !== work));
    if (this.#asked !== null || !this.#env.hasBeenActive()) return;
    this.#asked = askToKeep(this.#env.storage());
  }

  /** A save the browser would not keep: the notice says so, unless it already did on this page. */
  notKept(work: KeptWork): void {
    if (this.#dismissed.has(work) || this.#shown.includes(work)) return;
    this.#set([...this.#shown, work]);
  }

  /** The person read the notice: it goes, and comes back on this page only for another kind. */
  dismiss(): void {
    for (const work of this.#shown) this.#dismissed.add(work);
    this.#set([]);
  }

  subscribe(listener: () => void): () => void {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  }

  #set(shown: readonly KeptWork[]): void {
    this.#shown = shown;
    for (const listener of [...this.#listeners]) listener();
  }
}

/** The page's watch, in a browser: one for every part of the page. */
export const keepWatch = new KeepWatch({
  storage: () => (typeof navigator === 'undefined' ? undefined : navigator.storage),
  hasBeenActive: () =>
    typeof navigator === 'undefined' ? false : (navigator.userActivation?.hasBeenActive ?? true),
});

/** What gives its room away when the storage is full: older copies (../blocks/last-programs.ts). */
const SPARE = ['matpilot.blocks.last.v1'];

/** Takes the older copies away; whether there were any. */
function makeRoom(storage: Partial<Pick<Storage, 'getItem' | 'removeItem'>>): boolean {
  const there = SPARE.filter((key) => storage.getItem?.(key) != null);
  for (const key of there) storage.removeItem?.(key);
  return there.length > 0;
}

/**
 * Keeps `text` under `key` as `setItem` does, for what has words of its own when it cannot be kept
 * (a made level, blocks handed to another page): where the storage is full, the older copies in it make
 * room first. Throws as `setItem` does.
 */
export function setWithRoom(
  key: string,
  text: string,
  storage: () => Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> = () => window.localStorage,
): void {
  try {
    storage().setItem(key, text);
  } catch (error) {
    if (!makeRoom(storage())) throw error;
    storage().setItem(key, text);
  }
}

/**
 * Keeps `text` under `key` in this browser's local storage, and tells the watch whether it was
 * kept. Reaching `localStorage` itself can throw (storage turned off), so it is reached inside.
 * Where the storage is full, the older copies in it make room first.
 */
export function keepText(
  key: string,
  text: string,
  work: KeptWork,
  watch: KeepWatch = keepWatch,
  storage: () => Pick<Storage, 'setItem'> & Partial<Pick<Storage, 'getItem' | 'removeItem'>> = () =>
    window.localStorage,
): boolean {
  const keep = () => {
    try {
      storage().setItem(key, text);
      return true;
    } catch {
      return false;
    }
  };
  const room = () => {
    try {
      return makeRoom(storage());
    } catch {
      return false;
    }
  };
  if (keep() || (room() && keep())) {
    watch.kept(work);
    return true;
  }
  watch.notKept(work);
  return false;
}

/** Removes `key` from this browser's local storage; false when the browser would not. */
export function forgetText(
  key: string,
  storage: () => Pick<Storage, 'removeItem'> = () => window.localStorage,
): boolean {
  try {
    storage().removeItem(key);
    return true;
  } catch {
    return false;
  }
}
