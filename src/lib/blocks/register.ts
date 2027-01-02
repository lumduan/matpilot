/**
 * One-time registration of MatPilot's blocks, their picture fields, their Python, and Blockly's
 * messages. Safe to call more than once (Blockly's registries outlive a hot-reloaded module).
 *
 * The blocks speak the language set by `applyBlockLanguage` (ADR 0029, step 3; ./language.ts):
 * each JSON block reads its words in that language when it is made.
 */
import * as Blockly from 'blockly/core';
import * as En from 'blockly/msg/en';
import type { Locale } from '../i18n/locales';
import { CONTROLLER_BLOCK_DEFINITIONS } from './controller-definitions';
import { defineJsonBlocks } from './define';
import { BLOCK_DEFINITIONS, type BlockJson } from './definitions';
import { registerFields } from './fields';
import { registerFunctionBlocks } from './functions';
import { registerGenerators } from './generator';
import { blockTexts, loadBlockTexts, setBlockLanguage, type BlockTexts } from './language';
import { registerMoreMotors } from './more-motors';
import { SHARED_BLOCK_DEFINITIONS, registerSharedBlocks } from './shared';
import { SIMPLE_BLOCK_DEFINITIONS } from './simple-definitions';
import { registerSwitchBlock } from './switch';
import { registerTasksBlock } from './tasks';
import { MESSAGE_BLOCK_DEFINITIONS } from './messages';
import { NAV_BLOCK_DEFINITIONS } from './navigator';
import { LIST_BLOCK_DEFINITIONS } from './lists';
import { WHEN_BLOCK_DEFINITIONS } from './events';
import { upgradeWorkspace } from './upgrade';

/** Every JSON block definition MatPilot registers. */
export const JSON_BLOCK_DEFINITIONS: readonly BlockJson[] = [
  ...BLOCK_DEFINITIONS,
  ...SIMPLE_BLOCK_DEFINITIONS,
  ...CONTROLLER_BLOCK_DEFINITIONS,
  ...MESSAGE_BLOCK_DEFINITIONS,
  ...NAV_BLOCK_DEFINITIONS,
  ...LIST_BLOCK_DEFINITIONS,
  ...WHEN_BLOCK_DEFINITIONS,
];

/** Those, and the 🌐 blocks (./shared.ts defines them): every JSON block, for the tests. */
export const ALL_JSON_BLOCK_DEFINITIONS: readonly BlockJson[] = [
  ...JSON_BLOCK_DEFINITIONS,
  ...SHARED_BLOCK_DEFINITIONS,
];

let registered = false;

export function registerBlocks(): void {
  if (registered) return;
  registered = true;
  if (!blockTexts()) Blockly.setLocale(En as unknown as Record<string, string>);
  registerFields();
  // The motor blocks name this mutator (⊕ adds a motor), so it must exist before they do.
  registerMoreMotors();
  defineJsonBlocks(JSON_BLOCK_DEFINITIONS);
  registerFunctionBlocks();
  registerSharedBlocks();
  registerSwitchBlock();
  registerTasksBlock();
  registerGenerators();
}

/** A language for the blocks, loaded: MatPilot's words and Blockly's own messages. */
export interface BlockLanguage {
  readonly locale: Locale;
  readonly texts: BlockTexts | null;
  /** Blockly's own translation, or null for English. */
  readonly blockly: Readonly<Record<string, string>> | null;
}

export const ENGLISH_BLOCKS: BlockLanguage = { locale: 'en', texts: null, blockly: null };

const loading = new Map<Locale, Promise<BlockLanguage>>();

/** Blockly's own words in a language (its menus), or null for English. */
function loadBlockly(locale: Locale): Promise<object | null> {
  if (locale === 'th') return import('blockly/msg/th');
  if (locale === 'es') return import('blockly/msg/es');
  return Promise.resolve(null);
}

/**
 * Loads a language's words for the blocks, bundled with the site and fetched from it only when
 * that language is shown. The same language is the same object each time.
 */
export function loadBlockLanguage(locale: Locale): Promise<BlockLanguage> {
  if (locale === 'en') return Promise.resolve(ENGLISH_BLOCKS);
  let promise = loading.get(locale);
  if (!promise) {
    promise = Promise.all([loadBlockTexts(locale), loadBlockly(locale)]).then(
      ([texts, blockly]) => ({
        locale,
        texts,
        blockly: blockly ? (blockly as unknown as Record<string, string>) : null,
      }),
    );
    // A failed load is tried again next time.
    promise.catch(() => loading.delete(locale));
    loading.set(locale, promise);
  }
  return promise;
}

/**
 * Makes the blocks made from now on speak this language: MatPilot's words, Blockly's own messages
 * (its menus, "if", "repeat"), and the table's choices over Blockly's. Blocks already made keep
 * their words until they are made again (./editor.ts does that).
 */
export function applyBlockLanguage(language: BlockLanguage): void {
  registerBlocks();
  // English first, so a message another language lacks is English, not the last language's.
  Blockly.setLocale(En as unknown as Record<string, string>);
  if (language.blockly) Blockly.setLocale(language.blockly);
  if (language.texts) Blockly.setLocale({ ...language.texts.blockly });
  setBlockLanguage(language.locale, language.texts);
}

/**
 * Makes a workspace's blocks again from what it saves, in the language set now (a change of
 * language): the same blocks, ids, fields and variables, so its Undo history still applies. Not
 * recorded for Undo; nothing in the program changes.
 */
export function remakeBlocks(workspace: Blockly.Workspace): void {
  const state = Blockly.serialization.workspaces.save(workspace);
  const wasEnabled = Blockly.Events.isEnabled();
  if (wasEnabled) Blockly.Events.disable();
  try {
    Blockly.serialization.workspaces.load(state, workspace);
  } finally {
    if (wasEnabled) Blockly.Events.enable();
  }
}

/** Loads a saved workspace, adding the "when the program starts" block if it is missing. */
export function loadWorkspace(workspace: Blockly.Workspace, state: object): void {
  Blockly.serialization.workspaces.load(upgradeWorkspace(state), workspace);
  ensureRequiredBlocks(workspace);
}

/**
 * Every program has one "when the program starts" block, which cannot be deleted. The "set up"
 * block is only needed for the detailed blocks, so it may be deleted; older saved workspaces
 * stored it as undeletable (ADR 0010). Only the main tab has one (ADR 0013).
 */
export function ensureRequiredBlocks(workspace: Blockly.Workspace): void {
  const existing = workspace.getBlocksByType('mp_program', false);
  const program =
    existing[0] ??
    Blockly.serialization.blocks.append({ type: 'mp_program', x: 24, y: 24 }, workspace);
  program.setDeletable(false);
  // A second one is a problem to fix (./generator.ts), so it must be deletable.
  for (const extra of existing.slice(1)) extra.setDeletable(true);
  for (const setup of workspace.getBlocksByType('mp_setup', false)) setup.setDeletable(true);
}
