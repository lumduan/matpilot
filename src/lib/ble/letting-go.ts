/**
 * Hubs that pages which are gone are still letting go of. Leaving a page while its program runs
 * sends STOP and waits for the hub's answer before the link is cut (`HubConnection.leave()`), and
 * the browser has one link to a hub, whichever page asked for it: a page that connects to the same
 * hub meanwhile would have its new link cut by the old page. So whoever connects waits here first,
 * after the browser's picker, which must be the first thing awaited in the press.
 */

/**
 * The longest a hub being let go keeps the next connection waiting: longer than leave() waits for
 * STOP (STOP_BEFORE_LEAVING_TIMEOUT_MS), so the next page never goes ahead of it.
 */
export const LET_GO_TIMEOUT_MS = 10_000;

let pending: Promise<void> = Promise.resolve();

/** A hub is being let go: `done` settles when its link is cut. */
export function lettingGo(done: Promise<unknown>): void {
  const bounded = new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, LET_GO_TIMEOUT_MS);
    const finish = () => {
      clearTimeout(timer);
      resolve();
    };
    done.then(finish, finish);
  });
  pending = Promise.all([pending, bounded]).then(() => undefined);
}

/** Resolves once no hub is being let go. Never rejects, and never waits long. */
export function hubsLetGo(): Promise<void> {
  return pending;
}
