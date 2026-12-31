/**
 * One thing kept in this browser that a page shows as it was read, and that another window of
 * MatPilot may change meanwhile (ADR 0031, D15): the Blocks page's program.
 *
 * MatPilot open twice shares one storage. Before this, each window kept its own program over the
 * other's: at the first change in the older window, and with no change at all when the site's
 * language was changed in the newer one, which makes both work out their program again. So a page
 * keeps only what was changed in it, and can ask what another window has kept since.
 */
import { keepText, type KeepWatch, type KeptWork } from './keep';

export class KeptText {
  readonly #key: string;
  readonly #work: KeptWork;
  readonly #storage: () => Pick<Storage, 'getItem' | 'setItem'>;
  readonly #watch: KeepWatch | undefined;
  /** What was kept when this page last read it or wrote it. */
  #seen: string | null = null;
  /** The browser would not keep what this page gave it last. */
  #refused = false;

  constructor(
    key: string,
    work: KeptWork,
    storage: () => Pick<Storage, 'getItem' | 'setItem'> = () => window.localStorage,
    watch?: KeepWatch,
  ) {
    this.#key = key;
    this.#work = work;
    this.#storage = storage;
    this.#watch = watch;
  }

  /** What is kept now; from here on it is what this page shows. */
  read(): string | null {
    this.#seen = this.#now();
    this.#refused = false;
    return this.#seen;
  }

  /** Keeps `text`, unless it is what this page read or kept last: then nothing was changed here. */
  keep(text: string): void {
    if (text === this.#seen && !this.#refused) return;
    this.#refused = !keepText(this.#key, text, this.#work, this.#watch, this.#storage);
    if (!this.#refused) this.#seen = text;
  }

  /** What another window has kept since this page read or kept it; null for nothing new. */
  news(): string | null {
    const now = this.#now();
    return now === this.#seen ? null : now;
  }

  #now(): string | null {
    try {
      return this.#storage().getItem(this.#key);
    } catch {
      return null;
    }
  }
}
