/**
 * What each block of a saved program is and says, by its id, for a program that is not in the
 * editor: the other robot's, while a run of two robots is stepped through (ADR 0028, step 18e).
 *
 * Blockly is imported here, so the page loads this module only when it is needed.
 */
import * as Blockly from 'blockly/core';
import type { Locale } from '../i18n/locales';
import { blockWords } from './block-words';
import { MAIN_TAB_NAME } from './program-file';
import { applyBlockLanguage, loadBlockLanguage, loadWorkspace, registerBlocks } from './register';
import { linkTab, MAIN_TAB_ID, type ProgramTab } from './tabs';

export interface SavedBlock {
  readonly type: string;
  /** Its words as the block shows them, in one line. */
  readonly words: string;
}

export type SavedBlocks = ReadonlyMap<string, SavedBlock>;

/** The blocks of a saved program, in the language the blocks speak now. */
export function savedBlocks(state: object): SavedBlocks {
  registerBlocks();
  const workspace = new Blockly.Workspace();
  const tabs: ProgramTab[] = [{ id: MAIN_TAB_ID, name: MAIN_TAB_NAME, workspace }];
  const wasEnabled = Blockly.Events.isEnabled();
  if (wasEnabled) Blockly.Events.disable();
  try {
    linkTab(workspace, () => tabs);
    loadWorkspace(workspace, state);
    return new Map(
      workspace
        .getAllBlocks(false)
        .filter((block) => !block.isShadow())
        .map((block) => [block.id, { type: block.type, words: blockWords(block) }]),
    );
  } finally {
    if (wasEnabled) Blockly.Events.enable();
    workspace.dispose();
  }
}

/**
 * The same in `locale`, the language the blocks are shown in. `wanted` is asked once its words are
 * there: the language is one for the page, so a late answer for a language no longer shown must
 * not set it back.
 */
export async function savedBlocksIn(
  states: readonly object[],
  locale: Locale,
  wanted: () => boolean,
): Promise<readonly SavedBlocks[] | null> {
  const language = await loadBlockLanguage(locale);
  if (!wanted()) return null;
  applyBlockLanguage(language);
  return states.map(savedBlocks);
}
