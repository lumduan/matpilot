/**
 * Copying a text box's text, in every browser the site is used in. The browser's clipboard first
 * (iPhone Safari and Android Chrome allow it when a button is pressed, offline too); where it is
 * missing or refuses (an old browser, a page not on https, a school's settings), the older way:
 * the box's text selected and "copy" asked for. When that is refused too, the text is left
 * selected, so one press of Copy in the browser's own menu takes it all.
 */

/** The parts of a `<textarea>` this uses. */
export interface TextBox {
  readonly value: string;
  focus(): void;
  setSelectionRange(start: number, end: number): void;
}

export interface CopyWays {
  readonly clipboard: Pick<Clipboard, 'writeText'> | undefined;
  /** The older way: copies what is selected, and says whether it did. */
  readonly copySelection: () => boolean;
}

/** Copies all of the box's text; `false` when the browser refused, the text then selected. */
export async function copyBox(box: TextBox, ways: CopyWays): Promise<boolean> {
  if (ways.clipboard) {
    try {
      await ways.clipboard.writeText(box.value);
      return true;
    } catch {
      // Refused: the older way.
    }
  }
  box.focus();
  // `select()` selects nothing on older iPhones; a range does.
  box.setSelectionRange(0, box.value.length);
  try {
    return ways.copySelection();
  } catch {
    return false;
  }
}
