/**
 * Defining JSON blocks that speak the language shown (ADR 0029, step 3): as Blockly's
 * `defineBlocksWithJsonArray`, except that each block reads its words in the blocks' language
 * (./language.ts) when it is made, so the same definition makes English or Thai blocks. With the
 * colours' names switched on, its circles have them too (./colour-names.ts).
 */
import * as Blockly from 'blockly/core';
import { withColourNames } from './colour-names';
import type { BlockJson } from './definitions';
import { blockTexts, localizeBlockJson, type BlockTexts } from './language';

/** Each JSON definition in a language's words, made once per table. */
const localized = new WeakMap<BlockTexts, Map<string, BlockJson>>();

/** A JSON block definition in the language shown now. */
export function inLanguage(json: BlockJson): BlockJson {
  const texts = blockTexts();
  if (!texts) return json;
  let table = localized.get(texts);
  if (!table) localized.set(texts, (table = new Map()));
  let made = table.get(json.type);
  if (!made) table.set(json.type, (made = localizeBlockJson(json, texts)));
  return made;
}

/** Defines the blocks not defined yet; each reads its words when it is made. */
export function defineJsonBlocks(definitions: readonly BlockJson[]): void {
  for (const json of definitions) {
    if (Blockly.Blocks[json.type]) continue;
    Blockly.Blocks[json.type] = {
      init(this: Blockly.Block) {
        this.jsonInit(withColourNames(inLanguage(json)));
      },
    };
  }
}
