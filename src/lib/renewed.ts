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
