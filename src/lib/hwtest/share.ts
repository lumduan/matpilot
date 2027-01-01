/**
 * Getting the report out of the browser without a server: copying it to the clipboard. (Saving it
 * as a file is src/hooks/downloadFile.ts, as for every other file.) The Python of a program and the
 * Monitor's text are copied with it too.
 */
import { copyBox } from '../learn/ask-ai/copy';

export interface ClipboardNavigatorLike {
  readonly clipboard?: { writeText(text: string): Promise<void> };
}

/**
 * Copies `text` to the clipboard. Where the Clipboard API is missing (it needs a secure context,
 * which a computer in the room giving MatPilot over http:// is not, ADR 0057) or refuses, the older
 * way. Resolves `false` when that is refused too; the caller then asks the user to copy by hand.
 */
export async function copyText(
  text: string,
  nav: ClipboardNavigatorLike | undefined = globalThis.navigator,
  older: (text: string) => Promise<boolean> = copyUnseen,
): Promise<boolean> {
  if (typeof nav?.clipboard?.writeText === 'function') {
    try {
      await nav.clipboard.writeText(text);
      return true;
    } catch {
      // Refused: the older way.
    }
  }
  return older(text);
}

/** The older way, for a text that is in no box: one nobody sees, there only for the moment. */
async function copyUnseen(text: string): Promise<boolean> {
  if (typeof document === 'undefined') return false;
  const before = document.activeElement;
  const box = document.createElement('textarea');
  box.value = text;
  box.readOnly = true;
  // In the window, so that nothing scrolls to it.
  Object.assign(box.style, { position: 'fixed', top: '0', left: '0', opacity: '0' });
  document.body.append(box);
  try {
    return await copyBox(box, {
      clipboard: undefined,
      copySelection: () => document.execCommand('copy'),
    });
  } finally {
    box.remove();
    if (before instanceof HTMLElement) before.focus({ preventScroll: true });
  }
}
