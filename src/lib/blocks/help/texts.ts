/**
 * The words of a block's help card (./card.ts): what the block does, when to use it and the
 * Python it makes, from "Every block" (../reference.ts), in the language the site shows (the
 * maintainer's ask of 2026-12-14: an English page explains in English, a Thai page in Thai, as
 * VS Code explains code on hover). The site gives the card another language's words with
 * `setBlockHelpTexts` (src/hooks/useBlockHelp.ts); until then, and in English, they are these.
 *
 * Pure: no Blockly, no DOM.
 */
import { entryId, referenceEntries, type BlockReference } from '../reference';

/** What a card says about one block. */
export interface BlockHelpWords {
  readonly what: string;
  readonly when: string;
  /** The Python it makes, as Every block shows it. */
  readonly python: string;
}

/** The card's headings, and the words around it on a touch screen (./sheet.ts). */
export interface BlockHelpLabels {
  readonly what: string;
  readonly when: string;
  readonly python: string;
  /** The block menu's item that shows the card. */
  readonly explain: string;
  /** The card's close button, for screen readers. */
  readonly close: string;
  /** The card's button that puts a toolbox block in the program. */
  readonly add: string;
  /** The one-time tip on a touch screen. */
  readonly hint: string;
  /** The window that asks for a value on a phone or a tablet (../value-dialog.ts). */
  readonly change: string;
  readonly ok: string;
  readonly cancel: string;
}

/** A language's words for the cards. */
export interface BlockHelpTexts {
  /** The language of the words (the card's `lang`). */
  readonly lang: string;
  /** The card's headings, and the words around it on a touch screen (./sheet.ts). */
  readonly labels: BlockHelpLabels;
  /** A block type's words, or null when Every block has no entry for it. */
  readonly of: (type: string) => BlockHelpWords | null;
}

/** Each block type's first entry in Every block (a block in two categories has two). */
const FIRST = new Map<string, BlockReference>();
for (const { block } of referenceEntries())
  if (!FIRST.has(block.type)) FIRST.set(block.type, block);

/** A block type's Every block entry, and its id on the page, or null. */
export function referenceOf(type: string): { block: BlockReference; id: string } | null {
  const block = FIRST.get(type);
  return block ? { block, id: entryId(block) } : null;
}

/** The cards' words in English, Every block's own. */
export const ENGLISH_HELP: BlockHelpTexts = {
  lang: 'en',
  labels: {
    what: 'What it does',
    when: 'Use it when',
    python: 'Python',
    explain: 'What does this block do?',
    close: 'Close',
    add: 'Add to the program',
    hint: 'Tap a block in the toolbox to see what it does.',
    change: 'Change value:',
    ok: 'OK',
    cancel: 'Cancel',
  },
  of: (type) => {
    const block = FIRST.get(type);
    return block ? { what: block.what, when: block.when, python: block.python } : null;
  },
};

let shown: BlockHelpTexts = ENGLISH_HELP;

/** The words the cards speak now. */
export const blockHelpTexts = (): BlockHelpTexts => shown;

/** Makes the cards speak another language; null puts the English back. */
export function setBlockHelpTexts(texts: BlockHelpTexts | null): void {
  shown = texts ?? ENGLISH_HELP;
}
