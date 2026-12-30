/**
 * Handing a link to the device's own share sheet (`navigator.share`), where a child on a phone finds
 * the apps they send things with (ADR 0042, amended 2026-12-29). Chrome and Safari on phones have it,
 * and some browsers on computers; an app's own browser on Android has not (MDN's
 * browser-compat-data, api/Navigator.json, `share`). The page hands over the link and its name,
 * and learns neither the app nor the person.
 */

/** The part of `navigator` this needs. */
export interface Sender {
  readonly share?: (data: LinkToSend) => Promise<void>;
  readonly canShare?: (data: LinkToSend) => boolean;
}

export interface LinkToSend {
  /** The level's or the program's name: the sheet and a mail's subject show it. */
  readonly title: string;
  readonly url: string;
}

/** Whether this browser can hand this link over. */
export function canSend(sender: Sender, link: LinkToSend): boolean {
  if (typeof sender.share !== 'function') return false;
  return typeof sender.canShare !== 'function' || sender.canShare(link);
}

/**
 * Opens the sheet. `closed`: it was put away without choosing (`AbortError`), or it is open already
 * (`InvalidStateError`), and there is nothing to say; `refused`: the browser would not
 * (Web Share, 2.1.2: https://www.w3.org/TR/web-share/#share-method).
 */
export async function send(
  sender: Sender,
  link: LinkToSend,
): Promise<'sent' | 'closed' | 'refused'> {
  try {
    await sender.share?.({ title: link.title, url: link.url });
    return 'sent';
  } catch (error) {
    const name = error instanceof Error ? error.name : '';
    return name === 'AbortError' || name === 'InvalidStateError' ? 'closed' : 'refused';
  }
}
