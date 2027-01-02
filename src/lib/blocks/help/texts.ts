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
  /** The two there are instead, when the program ends with a block that holds others ("repeat"). */
  readonly addInside: string;
  readonly addBelow: string;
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
  /**
   * A block type's words, or null when Every block has no entry for it. A type with several
   * entries ("if", "if … else", "if … else if") has them by place: `entry` 0 is the first.
   */
  readonly of: (type: string, entry?: number) => BlockHelpWords | null;
}

/** Each block type's entries in Every block, in the page's order: one, but for "if". */
const ENTRIES = new Map<string, BlockReference[]>();
for (const { block } of referenceEntries()) {
  ENTRIES.set(block.type, [...(ENTRIES.get(block.type) ?? []), block]);
}

/** A block type's Every block entry (its first, or the one asked for), and its id on the page. */
export function referenceOf(type: string, entry = 0): { block: BlockReference; id: string } | null {
  const entries = ENTRIES.get(type);
  const block = entries?.[entry] ?? entries?.[0];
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
    addInside: 'Add inside',
    addBelow: 'Add below',
    hint: 'Tap a block in the toolbox to see what it does.',
    change: 'Change value:',
    ok: 'OK',
    cancel: 'Cancel',
  },
  of: (type, entry) => {
    const block = referenceOf(type, entry)?.block;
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
