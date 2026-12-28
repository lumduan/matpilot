/**
 * Saving something that changes many times in a row, such as a mat while the robot is dragged on
 * it: the first change is saved at once, and the next ones at most once every `everyMs`, the
 * newest only. Nothing is left waiting when the page is left: call `saveNow` then.
 *
 * Before this the save waited until the changes had stopped, and leaving the page in between
 * dropped it (found on the Mats page, 2026-12-29).
 */
export class SaveSoon<T> {
  readonly #save: (value: T) => void;
  readonly #everyMs: number;
  /** By id: the timer until it may be saved again, and the newest change not yet saved. */
  readonly #going = new Map<
    string,
    { timer: ReturnType<typeof setTimeout>; waiting: { readonly value: T } | null }
  >();

  constructor(save: (value: T) => void, everyMs: number) {
    this.#save = save;
    this.#everyMs = everyMs;
  }

  change(id: string, value: T): void {
    const going = this.#going.get(id);
    if (going) going.waiting = { value };
    else this.#saveAndWait(id, value);
  }

  #saveAndWait(id: string, value: T): void {
    const timer = setTimeout(() => {
      const waiting = this.#going.get(id)?.waiting;
      if (waiting) this.#saveAndWait(id, waiting.value);
      else this.#going.delete(id);
    }, this.#everyMs);
    this.#going.set(id, { timer, waiting: null });
    this.#save(value);
  }

  /** Saves what is waiting: for a page that is being left. */
  saveNow(): void {
    for (const [id, { timer, waiting }] of [...this.#going]) {
      clearTimeout(timer);
      this.#going.delete(id);
      if (waiting) this.#save(waiting.value);
    }
  }

  /** Forgets a change that is waiting: the thing itself is being deleted. */
  forget(id: string): void {
    clearTimeout(this.#going.get(id)?.timer);
    this.#going.delete(id);
  }
}
