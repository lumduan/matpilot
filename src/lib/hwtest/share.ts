/**
 * Getting the report out of the browser without a server: copying it to the clipboard. (Saving it
 * as a file is src/hooks/downloadFile.ts, as for every other file.)
 */

export interface ClipboardNavigatorLike {
  readonly clipboard?: { writeText(text: string): Promise<void> };
}

/**
 * Copies `text` to the clipboard. Resolves `false` when the Clipboard API is missing (it needs a
 * secure context) or the browser refuses; the caller then asks the user to copy by hand.
 */
export async function copyText(
  text: string,
  nav: ClipboardNavigatorLike | undefined = globalThis.navigator,
): Promise<boolean> {
  if (typeof nav?.clipboard?.writeText !== 'function') return false;
  try {
    await nav.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
