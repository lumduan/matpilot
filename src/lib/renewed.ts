/**
 * The site was renewed while a page stood open (ADR 0024, D12). A page loads some of its parts only
 * when they are needed (the Python editor, reading a PDF), and Cloudflare Pages serves a file of an
 * earlier release no longer: on 2026-12-31 it answered 404. The press then does nothing, or says
 * something about the internet that is not so.
 */

/** A script or stylesheet of the build, whose name changes whenever its content does. */
const BUILT = '/_next/static/';

/** The address of the build's own file that did not load, or null for anything else that failed. */
export function builtFile(target: unknown, origin: string): string | null {
  const { tagName, src, href } = (target ?? {}) as Partial<
    Record<'tagName' | 'src' | 'href', unknown>
  >;
  const address = tagName === 'SCRIPT' ? src : tagName === 'LINK' ? href : null;
  return typeof address === 'string' && address.startsWith(`${origin}${BUILT}`) ? address : null;
}

/**
 * Told to the window when a worker did not start (./sim/run.ts): the page hears nothing of the
 * files a worker loads for itself, and the worker does not say which one was missing.
 */
export const WORKER_FAILED = 'matpilot:worker-failed';

/** A worker did not start: the page finds out why (useRenewed). */
export const workerFailed = (): void => {
  window.dispatchEvent(new Event(WORKER_FAILED));
};

/**
 * True when one of the build's scripts on this page is gone from the host. Among them is the one
 * that names the worker's files: when those are new, so is its own name.
 */
export async function scriptsGone(
  scripts: Iterable<unknown>,
  origin: string,
  gone: (address: string) => Promise<boolean> = isGone,
): Promise<boolean> {
  const built = [...scripts].flatMap((script) => builtFile(script, origin) ?? []);
  return (await Promise.all([...new Set(built)].map((address) => gone(address)))).includes(true);
}

/** True when the host answers that the file is gone: without the internet there is no answer. */
export async function isGone(
  address: string,
  ask: (address: string, init: RequestInit) => Promise<Pick<Response, 'status'>> = fetch,
): Promise<boolean> {
  try {
    return (await ask(address, { method: 'HEAD', cache: 'no-store' })).status === 404;
  } catch {
    return false;
  }
}
